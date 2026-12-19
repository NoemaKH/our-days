// One endpoint for everything. The couple code is a bearer secret: it travels in the
// x-couple header (never a query string, so it stays out of request logs) and only its
// SHA-256 hash is stored.
import { hasDb, hashCode, newCode, createCouple, getCouple, setSettings, putMark, deleteMark, putTouch, getLetter, putLetter, hold, putThanks, getGame, putGame, seeGame, getPages, currentPage, getStrokes, lastDrawn, putStroke, goneStroke, turnPage, petMeta, petImages, putPet, deletePet, putReact, putPush, getPush, dropPush, toldPush, claimAsks, putAnswer } from '../lib/store.js';
import { pushKeys, cleanSub, okEndpoint, tell, turnNotice, askNotice } from '../lib/push.js';
import crypto from 'node:crypto';
import * as CRIB from '../public/crib.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/, MD = /^\d{2}-\d{2}$/, PATH = /^(\d{1,3},\d{1,3} ?){2,40}$/, CODE = /^[A-Za-z0-9_-]{32}$/;
const rng = () => crypto.randomInt(0, 2 ** 32) / 2 ** 32;
const W = (w) => (w === 'a' || w === 'b' ? w : '');
// a short summary of the game for the main state (the widget and the face bar's dot use it)
const brief = (g) => (g ? { v: g.v, phase: g.state.phase, needs: CRIB.needs(g.state), pegs: { a: g.state.pegs.a[0], b: g.state.pegs.b[0] }, back: { a: g.state.pegs.a[1], b: g.state.pegs.b[1] }, dealer: g.state.dealer, n: g.state.n, winner: g.state.winner, at: g.state.at } : null);
// the doodle page in one line for the main state
async function doodleBrief(id) {
  const pages = await getPages(id); if (!pages) return null;
  const cur = currentPage(pages), p = pages.find((x) => x.page === cur) || { count: 0 };
  return { page: cur, count: p.count, last: await lastDrawn(id, cur), turned: pages.filter((x) => x.turned && x.count).length };
}
const gameOut = (g, who, extra = {}) => ({ game: g ? CRIB.view(g.state, who) : null, v: g ? g.v : 0, seen: g ? g.seen : { a: 0, b: 0 }, now: Date.now(), ...extra });
// The sketchbook. A page is 1000 wide and 1333 tall; a stroke is up to 800 points on it.
const PTS = /^\d{1,4},\d{1,4}( \d{1,4},\d{1,4}){0,799}$/, SID = /^[A-Za-z0-9_-]{6,24}$/, HEX = /^#[0-9A-Fa-f]{6}$/;
const IMG = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/;
// past either of these a page asks to be turned: a whole page must stay well inside one response (Vercel caps a response at 4.5 MB)
export const PAGE_MAX = 3000, PAGE_POINTS = 2400000; // strokes, and characters of points
export function cleanStroke(b, now = Date.now()) {
  if (!b || !W(b.who) || !SID.test(b.id || '') || !HEX.test(b.color || '') || typeof b.pts !== 'string' || !PTS.test(b.pts)) return null;
  const page = Math.floor(+b.page), w = Math.floor(+b.w);
  if (!(page >= 1) || !(w >= 2 && w <= 60)) return null;
  return { page, id: b.id, who: b.who, color: b.color, w, pts: b.pts, dur: Math.max(0, Math.min(60000, Math.floor(+b.dur) || 0)), at: now };
}
export function cleanPet(b, now = Date.now()) {
  if (!b || !W(b.who) || !DAY.test(b.day || '')) return null;
  // today on any phone on earth: no later than tomorrow in UTC
  if (Date.parse(b.day + 'T00:00:00Z') > now + 864e5) return null;
  const caption = str(b.caption, 140);
  if (b.img == null) return { day: b.day, who: b.who, caption, at: now };
  if (typeof b.img !== 'string' || typeof b.thumb !== 'string' || b.img.length > 1500000 || b.thumb.length > 200000 || !IMG.test(b.img) || !IMG.test(b.thumb)) return null;
  const w = Math.floor(+b.w) || 0, h = Math.floor(+b.h) || 0;
  if (w < 1 || h < 1 || w > 4096 || h > 4096) return null;
  return { day: b.day, who: b.who, img: b.img, thumb: b.thumb, caption, w, h, at: now };
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function cleanSettings(s) {
  if (!s || typeof s !== 'object') return null;
  const start = DAY.test(s.start) ? s.start : null;
  if (!start) return null;
  const names = { a: str(s.names && s.names.a, 40), b: str(s.names && s.names.b, 40) };
  const dates = Array.isArray(s.dates) ? s.dates.slice(0, 6).filter((d) => d && MD.test(d.md) && ['birthday', 'anniversary'].includes(d.kind))
    .map((d) => ({ md: d.md, kind: d.kind, who: ['a', 'b'].includes(d.who) ? d.who : '' })) : [];
  const births = {};
  for (const w of ['a', 'b']) {
    const b = s.births && s.births[w]; if (!b || typeof b !== 'object' || !DAY.test(b.date)) continue;
    const y = +b.date.slice(0, 4), pl = b.place || {};
    const lat = +pl.lat, lon = +pl.lon, tz = typeof pl.tz === 'string' ? pl.tz : '';
    if (y < 1900 || y > new Date().getFullYear() || !(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180) || !/^[A-Za-z]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz) || tz.length > 40) continue;
    births[w] = { date: b.date, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || '') ? b.time : '', place: { name: str(pl.name, 90), lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, tz } };
  }
  return { start, names, dates, births };
}

export function cleanMark(b) {
  if (!b || !DAY.test(b.day) || !['a', 'b'].includes(b.who)) return null;
  const path = str(b.path, 400);
  if (path && !PATH.test(path)) return null;
  const dur = Number.isFinite(+b.dur) ? Math.max(0, Math.min(20000, Math.floor(+b.dur))) : 0;
  return { day: b.day, who: b.who, path, dir: ['a', 'b'].includes(b.dir) ? b.dir : '', note: str(b.note, 2000), at: Number.isFinite(+b.at) ? Math.floor(+b.at) : Date.now(), dur };
}

// A sealed letter opens at midnight on its date in the writer's own time zone (tz is the
// writer's getTimezoneOffset for that date, in minutes). Before then nobody, the writer
// included, gets the text back: both partners hold the same code, so the server cannot
// tell writer from reader, and sealing it for everyone is the only seal that holds.
export const opensAt = (opens, tz) => { const [y, m, d] = opens.split('-').map(Number); return Date.UTC(y, m - 1, d) + tz * 60000; };
export function shapeLetters(rows, now = Date.now()) {
  return (rows || []).map((l) => {
    const open = now >= opensAt(l.opens, Number(l.tz) || 0);
    return { who: l.who, opens: l.opens, at: Number(l.at) || 0, open, body: open ? l.body : '' };
  });
}
export function cleanLetter(b, now = Date.now()) {
  if (!b || !['a', 'b'].includes(b.who) || !DAY.test(b.opens)) return null;
  const tz = Math.floor(+b.tz);
  if (!Number.isFinite(tz) || tz < -840 || tz > 840) return null;
  const body = str(b.body, 6000);
  if (!body) return null;
  const at = opensAt(b.opens, tz);
  if (at <= now || at - now > 400 * 864e5) return null;
  return { who: b.who, opens: b.opens, tz, body, at: now };
}

// After a move, tell the other player's phones it is their turn, unless they are at the table and can see it.
// A notice that can't be sent never fails the move.
const AT_TABLE = 13000; // an open table is marked at most every 8 s, on a 2.5 s poll
async function notify(id, before, after, who, seen) {
  try {
    const to = CRIB.other(who);
    if (Date.now() - (seen[to] || 0) < AT_TABLE) return;
    const subs = (await getPush(id, to)).filter((p) => p.turns); if (!subs.length) return;
    const c = await getCouple(id), n = turnNotice(before, after, who, c && c.settings.names); if (!n) return;
    const due = n.once ? subs.filter((s) => s.told !== n.once) : subs; if (!due.length) return;
    const { sent, dead } = await tell(due, { title: n.title, body: n.body });
    if (dead.length) await dropPush(id, dead);
    if (sent && n.once) await toldPush(id, to, n.once);
  } catch (e) { console.error('notify failed', (e && e.name) || 'unknown'); }
}

// An answer to the day's question has been shared: tell the partner's phones that asked, once a day. A notice that can't be
// sent never fails the answer.
async function notifyAnswer(id, m) {
  try {
    const to = CRIB.other(m.who), due = await claimAsks(id, to, m.day); if (!due.length) return;
    const c = await getCouple(id), both = !!(c && c.answers.some((x) => x.day === m.day && x.who === to));
    const { dead } = await tell(due, askNotice(m.who, c && c.settings.names, both));
    if (dead.length) await dropPush(id, dead);
  } catch (e) { console.error('notify failed', (e && e.name) || 'unknown'); }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // On Vercel without a database the in-memory store would silently lose data between
  // requests, so refuse instead; the app then keeps lines on the phone.
  if (!hasDb && process.env.VERCEL) return res.status(503).json({ error: 'no database connected' });
  try {
    if (req.method === 'POST' && req.body && req.body.action === 'create') {
      const settings = cleanSettings(req.body.settings);
      if (!settings) return res.status(400).json({ error: 'bad settings' });
      const code = newCode();
      await createCouple(hashCode(code), settings);
      return res.status(201).json({ code, shared: hasDb });
    }
    const code = req.headers['x-couple'];
    if (typeof code !== 'string' || !CODE.test(code)) return res.status(401).json({ error: 'missing code' });
    const id = hashCode(code);
    if (req.method === 'GET' && req.headers['x-part'] === 'game') {
      const who = W(req.headers['x-who']), g = await getGame(id);
      if (g === undefined) return res.status(404).json({ error: 'not found' });
      // "here now" for the other player: refreshed at most every 8 seconds
      if (g && who && Date.now() - (g.seen[who] || 0) > 8000) { g.seen[who] = Date.now(); await seeGame(id, who, g.seen[who]); }
      return res.status(200).json(gameOut(g, who));
    }
    if (req.method === 'GET' && req.headers['x-part'] === 'push') return res.status(200).json({ key: (await pushKeys()).publicKey });
    if (req.method === 'GET' && req.headers['x-part'] === 'doodle') {
      const pages = await getPages(id);
      if (!pages) return res.status(404).json({ error: 'not found' });
      const cur = currentPage(pages), want = Math.floor(+req.headers['x-page']) || cur, page = want >= 1 && want <= cur ? want : cur;
      // a phone may ask about a page that has since been turned: it gets that page (shown), and page says which is open now
      const since = page === want ? Math.max(0, Math.floor(+req.headers['x-since']) || 0) : 0;
      return res.status(200).json({ page: cur, shown: page, pages, strokes: await getStrokes(id, page, since), full: !since, now: Date.now() });
    }
    if (req.method === 'GET' && req.headers['x-part'] === 'pets') {
      const days = String(req.headers['x-days'] || '').split(',').filter((d) => DAY.test(d)).slice(0, 120);
      if (!(await getPages(id))) return res.status(404).json({ error: 'not found' });
      return res.status(200).json({ pets: days.length ? await petImages(id, days, req.headers['x-size'] === 'full') : [] });
    }
    if (req.method === 'GET') {
      const c = await getCouple(id);
      if (!c) return res.status(404).json({ error: 'not found' });
      const touches = {}, kinds = {}; for (const t of c.touches || []) { touches[t.who] = Number(t.at) || 0; kinds[t.who] = t.kind || 'beat'; }
      return res.status(200).json({ settings: c.settings, marks: c.marks, touches, touchKinds: kinds, thanks: c.thanks || [], answers: c.answers || [], reacts: c.reacts || [], letters: shapeLetters(c.letters), game: brief(await getGame(id)), doodle: await doodleBrief(id), pets: await petMeta(id), shared: hasDb, now: Date.now() });
    }
    if (req.method !== 'POST' || !req.body) return res.status(405).json({ error: 'method' });
    const a = req.body.action;
    if (a === 'settings') {
      const s = cleanSettings(req.body.settings);
      if (!s) return res.status(400).json({ error: 'bad settings' });
      return (await setSettings(id, s)) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'mark') {
      const m = cleanMark(req.body);
      if (!m) return res.status(400).json({ error: 'bad mark' });
      return (await putMark(id, m)) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'unmark') {
      if (!DAY.test(req.body.day) || !['a', 'b'].includes(req.body.who)) return res.status(400).json({ error: 'bad mark' });
      await deleteMark(id, req.body.day, req.body.who);
      return res.status(200).json({ ok: true });
    }
    if (a === 'touch') {
      if (!['a', 'b'].includes(req.body.who)) return res.status(400).json({ error: 'bad touch' });
      return (await putTouch(id, req.body.who, Date.now(), ['breathe', 'paw'].includes(req.body.kind) ? req.body.kind : 'beat')) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'hold') {
      if (!['a', 'b'].includes(req.body.who)) return res.status(400).json({ error: 'bad hold' });
      const now = Date.now(), r = await hold(id, req.body.who, req.body.on ? now + 4000 : 0);
      return r ? res.status(200).json({ now, together: !!req.body.on && r.other > now }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'answer') {
      const x = { day: req.body.day, who: W(req.body.who), q: str(req.body.q, 200), text: str(req.body.text, 1000).trim(), at: Date.now() };
      if (!DAY.test(x.day) || !x.who || !x.text || !/^.{9,}\?$/.test(x.q)) return res.status(400).json({ error: 'bad answer' });
      if (!(await putAnswer(id, x))) return res.status(404).json({ error: 'not found' });
      await notifyAnswer(id, x);
      return res.status(200).json({ ok: true });
    }
    if (a === 'thanks') {
      if (!DAY.test(req.body.day) || !['a', 'b'].includes(req.body.who)) return res.status(400).json({ error: 'bad thanks' });
      const ok = await putThanks(id, { day: req.body.day, who: req.body.who, text: str(req.body.text, 280), at: Date.now() });
      return ok ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'letter') {
      const l = cleanLetter(req.body);
      if (!l) return res.status(400).json({ error: 'bad letter' });
      const old = await getLetter(id, l.who, l.opens);
      if (old && Date.now() >= opensAt(l.opens, Number(old.tz) || 0)) return res.status(409).json({ error: 'already opened' });
      return (await putLetter(id, l)) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'game') {
      const who = W(req.body.who), m = req.body.move || {}, v = Math.floor(+req.body.v) || 0;
      if (!who) return res.status(400).json({ error: 'bad game move' });
      const g = await getGame(id);
      if (g === undefined) return res.status(404).json({ error: 'not found' });
      if ((g ? g.v : 0) !== v) return res.status(409).json(gameOut(g, who, { error: 'moved on' }));
      let next;
      try {
        if (m.type === 'new') {
          // a fresh game when there is none or the last one is over; starting over mid-game needs m.over
          if (g && g.state.phase !== 'done' && !m.over) return res.status(409).json(gameOut(g, who, { error: 'game in progress' }));
          next = CRIB.rematch(g ? g.state : null, rng, g && g.state.phase !== 'done' ? { setAside: who } : {});
        } else {
          if (!g) return res.status(400).json(gameOut(g, who, { error: 'No game yet.' }));
          next = CRIB.apply(g.state, who, m, rng);
        }
      } catch (e) {
        if (e instanceof CRIB.MoveError) return res.status(400).json(gameOut(g, who, { error: e.message }));
        throw e;
      }
      const nv = await putGame(id, next, v);
      if (!nv) return res.status(409).json(gameOut(await getGame(id), who, { error: 'moved on' }));
      const seen = g ? g.seen : { a: 0, b: 0 }; seen[who] = Date.now(); await seeGame(id, who, seen[who]);
      await notify(id, g ? g.state : null, next, who, seen);
      return res.status(200).json(gameOut({ state: next, v: nv, seen }, who));
    }
    if (a === 'leave') {
      // the table was closed or the phone put away: from now on a turn is worth a notice
      const who = W(req.body.who); if (!who) return res.status(400).json({ error: 'bad leave' });
      const g = await getGame(id); if (g === undefined) return res.status(404).json({ error: 'not found' });
      if (g) await seeGame(id, who, Math.min(g.seen[who] || 0, Date.now() - AT_TABLE));
      return res.status(200).json({ ok: true });
    }
    if (a === 'push') {
      const who = W(req.body.who), sub = cleanSub(req.body.sub);
      if (!who || !sub) return res.status(400).json({ error: 'bad subscription' });
      return (await putPush(id, who, sub, Date.now(), { turns: req.body.turns !== false, asks: req.body.asks === true })) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'unpush') {
      if (!okEndpoint(req.body.endpoint)) return res.status(400).json({ error: 'bad subscription' });
      await dropPush(id, [req.body.endpoint]); return res.status(200).json({ ok: true });
    }
    if (a === 'pushtest') {
      // to this phone only, and only if it is signed up under this calendar
      const who = W(req.body.who), mine = who ? (await getPush(id, who)).filter((s) => s.endpoint === req.body.endpoint) : [];
      if (!mine.length) return res.status(404).json({ error: 'not signed up' });
      const { sent, dead } = await tell(mine, req.body.kind === 'asks' ? { title: 'Question notices are on', body: 'This is what it looks like when today\'s question is answered.', tag: 'question', go: 'day' } : { title: 'Cribbage notices are on', body: 'This is what it looks like when it\'s your turn.' });
      if (dead.length) await dropPush(id, dead);
      return sent ? res.status(200).json({ ok: true }) : res.status(502).json({ error: 'not delivered' });
    }
    if (a === 'stroke') {
      const x = cleanStroke(req.body);
      if (!x) return res.status(400).json({ error: 'bad stroke' });
      const pages = await getPages(id);
      if (!pages) return res.status(404).json({ error: 'not found' });
      // a stroke lands on the page it was drawn on, even if that page was turned while it was on its way
      if (x.page > currentPage(pages)) return res.status(400).json({ error: 'no such page' });
      const pg = pages.find((p) => p.page === x.page);
      if (pg && (pg.count >= PAGE_MAX || pg.size + x.pts.length > PAGE_POINTS)) return res.status(409).json({ error: 'page full', page: currentPage(pages) });
      await putStroke(id, x);
      return res.status(200).json({ ok: true, at: x.at, page: currentPage(pages) });
    }
    if (a === 'unstroke') {
      const page = Math.floor(+req.body.page);
      if (!W(req.body.who) || !(page >= 1) || !SID.test(req.body.id || '')) return res.status(400).json({ error: 'bad stroke' });
      return (await goneStroke(id, page, req.body.id, req.body.who, Date.now())) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not yours or not there' });
    }
    if (a === 'turn') {
      const page = Math.floor(+req.body.page), who = W(req.body.who);
      if (!who || !(page >= 1)) return res.status(400).json({ error: 'bad page' });
      const pages = await getPages(id);
      if (!pages) return res.status(404).json({ error: 'not found' });
      const cur = currentPage(pages), pg = pages.find((p) => p.page === page);
      if (page !== cur) return res.status(200).json({ page: cur }); // already turned by the other phone
      if (!pg || !pg.count) return res.status(409).json({ error: 'blank page', page: cur });
      await turnPage(id, page, who, Date.now());
      return res.status(200).json({ page: page + 1 });
    }
    if (a === 'pet') {
      const p = cleanPet(req.body);
      if (!p) return res.status(400).json({ error: 'bad photo' });
      return (await putPet(id, p)) ? res.status(200).json(p.img ? { ok: true, at: p.at } : { ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'react') {
      // a photo can only be reacted to by the other one; a doodle page by either
      const who = W(req.body.who), t = String(req.body.target || ''), kind = ['heart', 'paw', 'spark', ''].includes(req.body.kind) ? req.body.kind : null;
      const m = /^pet:(\d{4}-\d{2}-\d{2}):([ab])$/.exec(t), pg = /^page:([1-9]\d{0,4})$/.test(t);
      if (!who || kind === null || !(m || pg) || (m && m[2] === who)) return res.status(400).json({ error: 'bad reaction' });
      return (await putReact(id, { target: t, who, kind, at: Date.now() })) ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'not found' });
    }
    if (a === 'unpet') {
      if (!DAY.test(req.body.day || '') || !W(req.body.who)) return res.status(400).json({ error: 'bad photo' });
      await deletePet(id, req.body.day, req.body.who);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    console.error('couple api error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
