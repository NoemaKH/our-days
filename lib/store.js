// Storage for Our days. Uses Postgres (Neon) when DATABASE_URL or POSTGRES_URL is set,
// otherwise an in-memory store (local development and tests only; it forgets on restart).
import crypto from 'node:crypto';

// The Neon integration may prefix its variables with the connection name (STORAGE_DATABASE_URL,
// OURDAYS_POSTGRES_URL...), so accept any *DATABASE_URL, then any *POSTGRES_URL.
function findUrl(env) {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.POSTGRES_URL) return env.POSTGRES_URL;
  const keys = Object.keys(env).sort();
  const k = keys.find((x) => /(^|_)DATABASE_URL$/.test(x) && !/UNPOOLED/.test(x)) || keys.find((x) => /(^|_)POSTGRES_URL$/.test(x));
  return k ? env[k] : '';
}
const URL_ = findUrl(process.env);
export const hasDb = !!URL_;

export const hashCode = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');
export const newCode = () => crypto.randomBytes(24).toString('base64url');

let sqlP = null, ready = null;
async function sql() {
  if (!sqlP) sqlP = import('@neondatabase/serverless').then(({ neon }) => neon(URL_));
  const s = await sqlP;
  if (!ready) ready = (async () => {
    await s`create table if not exists od_couples (id text primary key, settings jsonb not null, created_at timestamptz not null default now())`;
    await s`create table if not exists od_marks (couple text not null references od_couples(id) on delete cascade, day date not null, who char(1) not null, path text not null default '', dir char(1) not null default '', note text not null default '', at bigint not null default 0, primary key (couple, day, who))`;
    await s`alter table od_marks add column if not exists dur int not null default 0`;
    await s`create table if not exists od_touches (couple text not null references od_couples(id) on delete cascade, who char(1) not null, at bigint not null, primary key (couple, who))`;
    await s`create table if not exists od_letters (couple text not null references od_couples(id) on delete cascade, who char(1) not null, opens date not null, tz int not null default 0, body text not null, at bigint not null, primary key (couple, who, opens))`;
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return s;
}

const mem = { couples: new Map(), marks: new Map(), touches: new Map(), letters: new Map() };

export async function createCouple(id, settings) {
  if (!hasDb) { mem.couples.set(id, settings); return; }
  const s = await sql();
  await s`insert into od_couples (id, settings) values (${id}, ${JSON.stringify(settings)}::jsonb)`;
}

export async function getCouple(id) {
  if (!hasDb) {
    if (!mem.couples.has(id)) return null;
    const mine = (m) => [...m.values()].filter((x) => x.couple === id).map(({ couple, ...r }) => r);
    return { settings: mem.couples.get(id), marks: mine(mem.marks), touches: mine(mem.touches), letters: mine(mem.letters) };
  }
  const s = await sql();
  const c = await s`select settings from od_couples where id = ${id}`;
  if (!c.length) return null;
  const marks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, path, dir, note, at, dur from od_marks where couple = ${id}`;
  const touches = await s`select who, at from od_touches where couple = ${id}`;
  const letters = await s`select who, to_char(opens, 'YYYY-MM-DD') as opens, tz, body, at from od_letters where couple = ${id}`;
  return { settings: c[0].settings, marks, touches, letters };
}

export async function setSettings(id, settings) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.couples.set(id, settings); return true; }
  const s = await sql();
  const r = await s`update od_couples set settings = ${JSON.stringify(settings)}::jsonb where id = ${id} returning id`;
  return r.length > 0;
}

export async function putMark(id, m) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.marks.set(`${id}|${m.day}|${m.who}`, { couple: id, ...m }); return true; }
  const s = await sql();
  const r = await s`insert into od_marks (couple, day, who, path, dir, note, at, dur) select ${id}, ${m.day}::date, ${m.who}, ${m.path}, ${m.dir}, ${m.note}, ${m.at}, ${m.dur} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, day, who) do update set path = excluded.path, dir = excluded.dir, note = excluded.note, at = excluded.at, dur = excluded.dur returning day`;
  return r.length > 0;
}

export async function deleteMark(id, day, who) {
  if (!hasDb) { mem.marks.delete(`${id}|${day}|${who}`); return true; }
  const s = await sql();
  await s`delete from od_marks where couple = ${id} and day = ${day}::date and who = ${who}`;
  return true;
}

export async function putTouch(id, who, at) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.touches.set(`${id}|${who}`, { couple: id, who, at }); return true; }
  const s = await sql();
  const r = await s`insert into od_touches (couple, who, at) select ${id}, ${who}, ${at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, who) do update set at = excluded.at returning who`;
  return r.length > 0;
}

export async function getLetter(id, who, opens) {
  if (!hasDb) { const l = mem.letters.get(`${id}|${who}|${opens}`); return l ? { tz: l.tz } : null; }
  const s = await sql();
  const r = await s`select tz from od_letters where couple = ${id} and who = ${who} and opens = ${opens}::date`;
  return r[0] || null;
}

export async function putLetter(id, l) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.letters.set(`${id}|${l.who}|${l.opens}`, { couple: id, ...l }); return true; }
  const s = await sql();
  const r = await s`insert into od_letters (couple, who, opens, tz, body, at) select ${id}, ${l.who}, ${l.opens}::date, ${l.tz}, ${l.body}, ${l.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, who, opens) do update set tz = excluded.tz, body = excluded.body, at = excluded.at returning who`;
  return r.length > 0;
}
