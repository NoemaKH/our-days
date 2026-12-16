// Storage for Our days. Uses Postgres (Neon) when DATABASE_URL or POSTGRES_URL is set,
// otherwise an in-memory store (local development and tests only; it forgets on restart).
import crypto from 'node:crypto';

const URL_ = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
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
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return s;
}

const mem = { couples: new Map(), marks: new Map() };

export async function createCouple(id, settings) {
  if (!hasDb) { mem.couples.set(id, settings); return; }
  const s = await sql();
  await s`insert into od_couples (id, settings) values (${id}, ${JSON.stringify(settings)}::jsonb)`;
}

export async function getCouple(id) {
  if (!hasDb) return mem.couples.has(id) ? { settings: mem.couples.get(id), marks: [...mem.marks.values()].filter((m) => m.couple === id) } : null;
  const s = await sql();
  const c = await s`select settings from od_couples where id = ${id}`;
  if (!c.length) return null;
  const marks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, path, dir, note, at from od_marks where couple = ${id}`;
  return { settings: c[0].settings, marks };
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
  const r = await s`insert into od_marks (couple, day, who, path, dir, note, at) select ${id}, ${m.day}::date, ${m.who}, ${m.path}, ${m.dir}, ${m.note}, ${m.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, day, who) do update set path = excluded.path, dir = excluded.dir, note = excluded.note, at = excluded.at returning day`;
  return r.length > 0;
}

export async function deleteMark(id, day, who) {
  if (!hasDb) { mem.marks.delete(`${id}|${day}|${who}`); return true; }
  const s = await sql();
  await s`delete from od_marks where couple = ${id} and day = ${day}::date and who = ${who}`;
  return true;
}
