// API checks against the in-memory store. Run: npm test
import { server } from './dev-server.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/api/couple`;
const call = (method, body, code) => fetch(base, { method, headers: { 'content-type': 'application/json', ...(code ? { 'x-couple': code } : {}) }, body: body ? JSON.stringify(body) : undefined });
let r = await call('POST', { action: 'create', settings: { start: '2026-12-16', names: { a: 'A', b: 'B' }, dates: [{ md: '07-04', kind: 'birthday', who: 'b' }, { md: '10-10', kind: 'anniversary' }] } });
const { code } = await r.json(); ok(r.status === 201 && /^[A-Za-z0-9_-]{32}$/.test(code), 'create returns a 32-char code');
r = await call('GET', null, code); let s = await r.json(); ok(r.status === 200 && s.settings.start === '2026-12-16' && s.settings.dates.length === 2, 'state returns settings');
r = await call('POST', { action: 'mark', day: '2026-12-16', who: 'a', dir: 'a', path: '10,10 50,50 90,90', note: 'hi' }, code); ok(r.status === 200, 'mark saves');
r = await call('POST', { action: 'mark', day: '2026-12-16', who: 'b', dir: 'b', path: '90,10 10,90' }, code); ok(r.status === 200, 'partner mark saves');
r = await call('GET', null, code); s = await r.json(); ok(s.marks.length === 2 && s.marks.find((m) => m.who === 'a').note === 'hi', 'both marks come back with the note');
r = await call('POST', { action: 'unmark', day: '2026-12-16', who: 'a' }, code); r = await call('GET', null, code); s = await r.json(); ok(s.marks.length === 1, 'unmark removes only that line');
ok((await call('GET', null, 'x'.repeat(32))).status === 404, 'unknown code is 404');
ok((await call('GET', null, 'short')).status === 401, 'malformed code is 401');
ok((await call('POST', { action: 'mark', day: '2026-12-16', who: 'c' }, code)).status === 400, 'bad partner letter refused');
ok((await call('POST', { action: 'mark', day: '2026-12-16', who: 'a', path: '<script>' }, code)).status === 400, 'bad path refused');
ok((await call('POST', { action: 'create', settings: { start: 'tomorrow' } })).status === 400, 'bad start date refused');
ok((await call('POST', { action: 'mark', day: '2026-12-17', who: 'a' }, 'y'.repeat(32))).status === 404, 'mark on unknown couple refused');
// stroke timing, heartbeats, sealed letters
r = await call('POST', { action: 'mark', day: '2026-12-18', who: 'b', dir: 'b', path: '90,10 10,90', dur: 1234 }, code);
r = await call('GET', null, code); s = await r.json(); ok(s.marks.find((m) => m.day === '2026-12-18').dur === 1234, 'stroke duration comes back for replay');
ok((await call('POST', { action: 'touch', who: 'b' }, code)).status === 200, 'heartbeat saves');
r = await call('GET', null, code); s = await r.json(); ok(s.touches.b > Date.now() - 60000 && !s.touches.a, 'heartbeat time comes back for the sender only');
ok((await call('POST', { action: 'touch', who: 'z' }, code)).status === 400, 'bad heartbeat sender refused');
const fut = new Date(Date.now() + 10 * 864e5), opens = fut.toISOString().slice(0, 10);
ok((await call('POST', { action: 'letter', who: 'a', opens, tz: 300, body: 'SECRET-WORDS' }, code)).status === 200, 'letter seals');
r = await call('GET', null, code); const raw = await r.text(); s = JSON.parse(raw);
ok(s.letters.length === 1 && s.letters[0].open === false && s.letters[0].body === '' && !raw.includes('SECRET-WORDS'), 'sealed letter text never leaves the server before its day');
ok((await call('POST', { action: 'letter', who: 'a', opens: '2020-01-01', tz: 0, body: 'x' }, code)).status === 400, 'letter dated in the past refused');
ok((await call('POST', { action: 'letter', who: 'a', opens, tz: 300, body: '   ' }, code)).status === 400, 'empty letter refused');
ok((await call('POST', { action: 'letter', who: 'a', opens, tz: 300, body: 'REWRITTEN' }, code)).status === 200, 'letter can be rewritten while sealed');
const realNow = Date.now; Date.now = () => realNow() + 11 * 864e5;
try {
  r = await call('GET', null, code); s = await r.json(); ok(s.letters[0].open === true && s.letters[0].body === 'REWRITTEN', 'letter opens on its day with the latest text');
  ok((await call('POST', { action: 'letter', who: 'a', opens, tz: 300, body: 'changed after' }, code)).status !== 200, 'opened letter cannot be changed');
} finally { Date.now = realNow; }
// breathing together and appreciation
r = await call('POST', { action: 'hold', who: 'a', on: true }, code); s = await r.json(); ok(r.status === 200 && s.together === false && s.now > 0, 'holding alone is not together yet');
r = await call('POST', { action: 'hold', who: 'b', on: true }, code); s = await r.json(); ok(s.together === true, 'both holding is together');
await call('POST', { action: 'hold', who: 'a', on: false }, code);
r = await call('POST', { action: 'hold', who: 'b', on: true }, code); s = await r.json(); ok(s.together === false, 'letting go ends it for the other');
ok((await call('POST', { action: 'touch', who: 'a', kind: 'breathe' }, code)).status === 200, 'breathing invitation saves');
r = await call('GET', null, code); s = await r.json(); ok(s.touchKinds.a === 'breathe' && s.touchKinds.b === 'beat', 'heartbeat kinds come back');
ok((await call('POST', { action: 'thanks', day: '2026-12-16', who: 'b', text: 'the way you laughed' }, code)).status === 200, 'appreciation saves');
r = await call('GET', null, code); s = await r.json(); ok(s.thanks.length === 1 && s.thanks[0].text === 'the way you laughed' && s.thanks[0].who === 'b', 'appreciation comes back');
ok((await call('POST', { action: 'answer', day: '2026-12-16', who: 'a', q: 'What has felt sweet to you?', text: 'y'.repeat(1400) }, code)).status === 200, 'an answer to the shared question saves');
r = await call('GET', null, code); s = await r.json(); ok(s.answers.length === 1 && s.answers[0].text.length === 1000 && s.answers[0].day === '2026-12-16', 'and comes back, capped at 1,000 characters');
ok((await call('POST', { action: 'answer', day: 'x', who: 'a', q: 'What has felt sweet to you?', text: 'y' }, code)).status === 400, 'an answer needs a real day');
ok((await call('POST', { action: 'thanks', day: '2026-12-16', who: 'b', text: 'x'.repeat(400) }, code)).status === 200, 'long appreciation is trimmed, not refused');
r = await call('GET', null, code); s = await r.json(); ok(s.thanks[0].text.length === 280, 'appreciation capped at 280 characters');
await call('POST', { action: 'thanks', day: '2026-12-16', who: 'b', text: '' }, code);
r = await call('GET', null, code); s = await r.json(); ok(s.thanks.length === 0, 'clearing an appreciation removes it');
// birth details for the charts
const bset = { start: '2026-12-16', names: { a: 'A', b: 'B' }, dates: [], births: { a: { date: '1990-07-04', time: '12:00', place: { name: 'Burlington, Vermont, US', lat: 44.4759, lon: -73.2121, tz: 'America/New_York' } }, b: { date: '1988-02-30x', time: '', place: { lat: 1, lon: 1, tz: 'UTC' } } } };
ok((await call('POST', { action: 'settings', settings: bset }, code)).status === 200, 'settings with birth details save');
r = await call('GET', null, code); s = await r.json();
ok(s.settings.births.a.place.lat === 44.48 && s.settings.births.a.time === '12:00' && !s.settings.births.b, 'birth details kept, rounded to about a kilometre; a bad date dropped');
const bad = JSON.parse(JSON.stringify(bset)); bad.births.a.place.tz = 'x; drop table'; bad.births.a.time = '25:99';
await call('POST', { action: 'settings', settings: bad }, code); r = await call('GET', null, code); s = await r.json();
ok(!s.settings.births.a, 'a bad time zone is refused');
// cribbage
{
  const gm = (who, move, v) => call('POST', { action: 'game', who, move, v }, code).then(async (x) => ({ status: x.status, ...(await x.json()) }));
  const gget = (who) => fetch(base, { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': who } }).then((x) => x.json());
  let g = await gget('a'); ok(g.game === null && g.v === 0, 'no game until one is started');
  g = await gm('a', { type: 'play', card: 'AS' }, 0); ok(g.status === 400, 'a move with no game is refused');
  g = await gm('a', { type: 'new' }, 0); ok(g.status === 200 && g.v === 1 && g.game.phase === 'discard' && g.game.hands.a.length === 6 && g.game.hands.b === 6, 'a new game deals six each; your view shows only your own cards');
  const raw = await (await fetch(base, { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': 'b' } })).text();
  ok(!raw.includes('"deck"') && JSON.parse(raw).game.starter === null, 'the deck and the starter never leave the server during the discard');
  ok((await gm('a', { type: 'new' }, 1)).status === 409, 'a second "new" mid-game is refused unless asked to start over');
  const ga = (await gget('a')).game, gb = (await gget('b')).game;
  ok((await gm('a', { type: 'discard', cards: ga.hands.a.slice(0, 2) }, 0)).status === 409, 'a move made against an old version is refused, with the current game');
  g = await gm('a', { type: 'discard', cards: ga.hands.a.slice(0, 2) }, 1); ok(g.status === 200 && g.v === 2 && g.game.hands.a.length === 4, 'your discard goes to the crib');
  const late = await gm('b', { type: 'discard', cards: gb.hands.b.slice(0, 2) }, 1);
  ok(late.status === 409 && late.v === 2, 'two phones discarding at once: the second is told to read again');
  g = await gm('b', { type: 'discard', cards: gb.hands.b.slice(0, 2) }, 2);
  ok(g.status === 200 && g.game.phase === 'peg' && /^[A2-9TJQK][SHDC]$/.test(g.game.starter) && typeof g.game.hands.a === 'number', 'both discards in: the starter is cut and play begins');
  const turn = g.game.peg.turn, nt = turn === 'a' ? 'b' : 'a';
  const mine = (await gget(nt)).game.hands[nt];
  ok((await gm(nt, { type: 'play', card: mine[0] }, g.v)).status === 400, 'playing out of turn is refused');
  const t = await gget(turn), card = t.game.hands[turn][0];
  g = await gm(turn, { type: 'play', card }, t.v); ok(g.status === 200 && g.game.peg.played[0].card === card, 'a card played is on the table for both');
  r = await call('GET', null, code); s = await r.json(); ok(s.game && s.game.needs[nt] === true && s.game.needs[turn] === false && s.game.v === g.v, 'the main state says whose move it is');
  const seen = await gget('b'); ok(seen.seen.b > Date.now() - 60000, 'opening the game marks you as here');
  g = await gm('a', { type: 'new', over: true }, g.v); ok(g.status === 200 && g.game.n === 2 && g.game.record.length === 1 && g.game.record[0].setAside && g.game.record[0].by === 'a', 'starting over mid-game deals a new game and notes the old one as set aside, by whom');
  { const b = await gget('b'); ok(b.game.last && b.game.last.setAside && b.game.last.by === 'a' && b.game.last.n === 1, "the other phone is told who set the game aside"); }
  ok((await gm('c', { type: 'new' }, g.v)).status === 400, 'a bad player is refused');
}
// the sketchbook: a shared doodle page and the pet love book
{
  const post = (b) => call('POST', b, code), dget = async (page, since) => (await fetch(base, { headers: { 'x-couple': code, 'x-part': 'doodle', ...(page ? { 'x-page': String(page) } : {}), ...(since ? { 'x-since': String(since) } : {}) } })).json();
  let d = await dget(); ok(d.page === 1 && d.strokes.length === 0 && d.pages.length === 1, 'the doodle book opens on a blank page 1');
  ok((await post({ action: 'turn', who: 'a', page: 1 })).status === 409, 'a blank page cannot be turned');
  ok((await post({ action: 'stroke', who: 'a', page: 1, id: 'abc123', color: '#14386B', w: 6, pts: '10,10 200,300 400,500', dur: 800 })).status === 200, 'a stroke saves');
  ok((await post({ action: 'stroke', who: 'a', page: 1, id: 'abc123', color: '#14386B', w: 6, pts: '10,10 20,20' })).status === 200 && (await dget()).strokes.length === 1, 'sending the same stroke twice keeps one');
  ok((await post({ action: 'stroke', who: 'b', page: 1, id: 'ben001', color: 'red', w: 6, pts: '1,1 2,2' })).status === 400, 'a colour that is not a hex code is refused');
  ok((await post({ action: 'stroke', who: 'b', page: 1, id: 'ben001', color: '#C0566B', w: 6, pts: '1,1 2,2"><script>' })).status === 400, 'points that are not numbers are refused');
  ok((await post({ action: 'stroke', who: 'b', page: 1, id: 'ben001', color: '#C0566B', w: 6, pts: Array(801).fill('5,5').join(' ') })).status === 400, 'a stroke of more than 800 points is refused');
  ok((await post({ action: 'stroke', who: 'b', page: 7, id: 'ben001', color: '#C0566B', w: 6, pts: '1,1 2,2' })).status === 400, 'a stroke for a page that is not open yet is refused');
  ok((await post({ action: 'stroke', who: 'b', page: 1, id: 'ben001', color: '#C0566B', w: 12, pts: '500,500 600,700' })).status === 200, "Ben's stroke saves");
  d = await dget(); const t0 = d.now;
  ok(d.strokes.length === 2 && d.strokes.map((x) => x.who).join('') === 'ab' && d.strokes[0].dur === 800, 'both strokes come back in order, with how long they took');
  r = await call('GET', null, code); s = await r.json(); ok(s.doodle && s.doodle.page === 1 && s.doodle.count === 2 && s.doodle.last.b > 0 && s.doodle.last.a > 0, 'the main state says the page and when each of you last drew');
  ok((await post({ action: 'unstroke', who: 'a', page: 1, id: 'ben001' })).status === 404, "you can't take back the other's stroke");
  ok((await post({ action: 'unstroke', who: 'b', page: 1, id: 'ben001' })).status === 200, 'you can take back your own');
  d = await dget(1, t0 - 5000); ok(d.strokes.some((x) => x.id === 'ben001' && x.gone) && !d.full, 'a delta since then carries the undo');
  d = await dget(); ok(d.strokes.length === 1 && d.full, 'a full read leaves the undone stroke out');
  r = await post({ action: 'turn', who: 'b', page: 1 }); ok(r.status === 200 && (await r.json()).page === 2, 'turning the page opens page 2');
  r = await post({ action: 'turn', who: 'a', page: 1 }); ok(r.status === 200 && (await r.json()).page === 2, 'the other phone turning the same page at once opens nothing more');
  d = await dget(); ok(d.page === 2 && d.strokes.length === 0 && d.pages[0].turned > 0 && d.pages[0].by === 'b' && d.pages[0].count === 1, 'page 1 is kept, turned by Ben, and page 2 is blank');
  d = await dget(1); ok(d.shown === 1 && d.strokes.length === 1 && d.full, 'a turned page can still be read whole (for the keepsake)');
  ok((await post({ action: 'stroke', who: 'a', page: 1, id: 'late01', color: '#14386B', w: 6, pts: '30,30 40,40' })).status === 200, 'a stroke drawn just before the page turned still lands on that page');
  // a page is also capped by the size of its lines, so it always fits in one answer
  { const big = Array.from({ length: 800 }, (_, i) => `${1000 - (i % 900)},${1333 - (i % 1200)}`).join(' ');
    let st = 0, n = 0; for (; n < 600; n++) { const r = await post({ action: 'stroke', who: 'a', page: 2, id: 'big' + String(n).padStart(5, '0'), color: '#14386B', w: 6, pts: big }); st = r.status; if (st !== 200) break; }
    ok(st === 409 && n > 100 && n * big.length <= 2400000, `a page of long lines asks to be turned before it outgrows one answer (after ${n} lines)`); }
  // pets
  const px = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg-bytes').toString('base64');
  const tk = new Date().toISOString().slice(0, 10);
  ok((await post({ action: 'pet', who: 'a', day: tk, img: px, thumb: px, w: 800, h: 1000, caption: 'Pip in the sun' })).status === 200, "Ada's pet photo saves");
  ok((await post({ action: 'pet', who: 'b', day: tk, img: 'data:text/html;base64,PHNjcmlwdD4=', thumb: px, w: 8, h: 8 })).status === 400, 'something that is not a picture is refused');
  ok((await post({ action: 'pet', who: 'b', day: tk, img: 'data:image/jpeg;base64,' + 'A'.repeat(1500001), thumb: px, w: 8, h: 8 })).status === 400, 'a photo over the size limit is refused');
  ok((await post({ action: 'pet', who: 'b', day: '2099-01-01', img: px, thumb: px, w: 8, h: 8 })).status === 400, 'a photo for a day far in the future is refused');
  r = await call('GET', null, code); const rawS = await r.text(); s = JSON.parse(rawS);
  ok(s.pets.length === 1 && s.pets[0].caption === 'Pip in the sun' && !rawS.includes('base64'), 'the main state lists the photo without carrying the picture');
  { const before = (await (await call('GET', null, code)).json()).pets[0].at;
    ok((await post({ action: 'pet', who: 'a', day: tk, caption: 'Pip, sun-drunk' })).status === 200, 'a caption can be changed without sending the photo again');
    const after = (await (await call('GET', null, code)).json()).pets[0]; ok(after.at === before && after.caption === 'Pip, sun-drunk', "a new caption keeps the photo's time, so it isn't announced as a new photo"); }
  const pg = async (days, full) => (await fetch(base, { headers: { 'x-couple': code, 'x-part': 'pets', 'x-days': days, ...(full ? { 'x-size': 'full' } : {}) } })).json();
  let p = await pg(tk); ok(p.pets.length === 1 && p.pets[0].src === px && p.pets[0].who === 'a', 'the picture comes on asking for its day');
  // reactions and a paw
  ok((await post({ action: 'react', who: 'b', target: `pet:${tk}:a`, kind: 'heart' })).status === 200, "Ben can leave a heart on Ada's photo");
  ok((await post({ action: 'react', who: 'a', target: `pet:${tk}:a`, kind: 'heart' })).status === 400, 'you cannot react to your own photo');
  ok((await post({ action: 'react', who: 'a', target: 'page:1', kind: 'spark' })).status === 200 && (await post({ action: 'react', who: 'a', target: 'page:1', kind: 'boom' })).status === 400, 'a doodle page takes a sticker; an unknown sticker is refused');
  ok((await post({ action: 'react', who: 'a', target: '<b>', kind: 'heart' })).status === 400, 'a made-up target is refused');
  r = await call('GET', null, code); s = await r.json(); ok(s.reacts.length === 2 && s.reacts.some((x) => x.target === `pet:${tk}:a` && x.who === 'b' && x.kind === 'heart'), 'reactions come back in the main state');
  ok((await post({ action: 'react', who: 'b', target: `pet:${tk}:a`, kind: '' })).status === 200 && (await (await call('GET', null, code)).json()).reacts.length === 1, 'a reaction can be taken off');
  ok((await post({ action: 'touch', who: 'a', kind: 'paw' })).status === 200 && (await (await call('GET', null, code)).json()).touchKinds.a === 'paw', 'a paw travels like a heartbeat');
  ok((await post({ action: 'unpet', who: 'a', day: tk })).status === 200 && (await pg(tk)).pets.length === 0, 'a photo can be taken out');
  ok((await fetch(base, { headers: { 'x-couple': 'z'.repeat(32), 'x-part': 'pets', 'x-days': tk } })).status === 404, 'pictures need the right code');
}
server.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
