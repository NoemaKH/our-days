// One endpoint for everything. The couple code is a bearer secret: it travels in the
// x-couple header (never a query string, so it stays out of request logs) and only its
// SHA-256 hash is stored.
import { hasDb, hashCode, newCode, createCouple, getCouple, setSettings, putMark, deleteMark } from '../lib/store.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/, MD = /^\d{2}-\d{2}$/, PATH = /^(\d{1,3},\d{1,3} ?){2,40}$/, CODE = /^[A-Za-z0-9_-]{32}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function cleanSettings(s) {
  if (!s || typeof s !== 'object') return null;
  const start = DAY.test(s.start) ? s.start : null;
  if (!start) return null;
  const names = { a: str(s.names && s.names.a, 40), b: str(s.names && s.names.b, 40) };
  const dates = Array.isArray(s.dates) ? s.dates.slice(0, 6).filter((d) => d && MD.test(d.md) && ['birthday', 'anniversary'].includes(d.kind))
    .map((d) => ({ md: d.md, kind: d.kind, who: ['a', 'b'].includes(d.who) ? d.who : '' })) : [];
  return { start, names, dates };
}

export function cleanMark(b) {
  if (!b || !DAY.test(b.day) || !['a', 'b'].includes(b.who)) return null;
  const path = str(b.path, 400);
  if (path && !PATH.test(path)) return null;
  return { day: b.day, who: b.who, path, dir: ['a', 'b'].includes(b.dir) ? b.dir : '', note: str(b.note, 2000), at: Number.isFinite(+b.at) ? Math.floor(+b.at) : Date.now() };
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
    if (req.method === 'GET') {
      const c = await getCouple(id);
      return c ? res.status(200).json({ ...c, shared: hasDb }) : res.status(404).json({ error: 'not found' });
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
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    console.error('couple api error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
