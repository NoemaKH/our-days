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
    await s`alter table od_touches add column if not exists kind text not null default 'beat'`;
    await s`create table if not exists od_holds (couple text not null references od_couples(id) on delete cascade, who char(1) not null, until bigint not null, primary key (couple, who))`;
    await s`create table if not exists od_thanks (couple text not null references od_couples(id) on delete cascade, day date not null, who char(1) not null, text text not null, at bigint not null, primary key (couple, day, who))`;
    await s`create table if not exists od_games (couple text primary key references od_couples(id) on delete cascade, state jsonb not null, v int not null default 1, seen_a bigint not null default 0, seen_b bigint not null default 0)`;
    await s`create table if not exists od_letters (couple text not null references od_couples(id) on delete cascade, who char(1) not null, opens date not null, tz int not null default 0, body text not null, at bigint not null, primary key (couple, who, opens))`;
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return s;
}

const mem = { games: new Map(), couples: new Map(), marks: new Map(), touches: new Map(), letters: new Map(), holds: new Map(), thanks: new Map() };

export async function createCouple(id, settings) {
  if (!hasDb) { mem.couples.set(id, settings); return; }
  const s = await sql();
  await s`insert into od_couples (id, settings) values (${id}, ${JSON.stringify(settings)}::jsonb)`;
}

export async function getCouple(id) {
  if (!hasDb) {
    if (!mem.couples.has(id)) return null;
    const mine = (m) => [...m.values()].filter((x) => x.couple === id).map(({ couple, ...r }) => r);
    return { settings: mem.couples.get(id), marks: mine(mem.marks), touches: mine(mem.touches), letters: mine(mem.letters), thanks: mine(mem.thanks) };
  }
  const s = await sql();
  const c = await s`select settings from od_couples where id = ${id}`;
  if (!c.length) return null;
  const marks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, path, dir, note, at, dur from od_marks where couple = ${id}`;
  const touches = await s`select who, at, kind from od_touches where couple = ${id}`;
  const thanks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, text, at from od_thanks where couple = ${id}`;
  const letters = await s`select who, to_char(opens, 'YYYY-MM-DD') as opens, tz, body, at from od_letters where couple = ${id}`;
  return { settings: c[0].settings, marks, touches, letters, thanks };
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

export async function putTouch(id, who, at, kind = 'beat') {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.touches.set(`${id}|${who}`, { couple: id, who, at, kind }); return true; }
  const s = await sql();
  const r = await s`insert into od_touches (couple, who, at, kind) select ${id}, ${who}, ${at}, ${kind} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, who) do update set at = excluded.at, kind = excluded.kind returning who`;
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

// Breathing together: each holder refreshes a short lease; the reply says whether the other is holding.
export async function hold(id, who, until) {
  const other = who === 'a' ? 'b' : 'a';
  if (!hasDb) {
    if (!mem.couples.has(id)) return null;
    mem.holds.set(`${id}|${who}`, { until }); const o = mem.holds.get(`${id}|${other}`);
    return { other: o ? o.until : 0 };
  }
  const s = await sql();
  const r = await s`insert into od_holds (couple, who, until) select ${id}, ${who}, ${until} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, who) do update set until = excluded.until returning who`;
  if (!r.length) return null;
  const o = await s`select until from od_holds where couple = ${id} and who = ${other}`;
  return { other: o.length ? Number(o[0].until) : 0 };
}

export async function putThanks(id, t) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; if (t.text) mem.thanks.set(`${id}|${t.day}|${t.who}`, { couple: id, ...t }); else mem.thanks.delete(`${id}|${t.day}|${t.who}`); return true; }
  const s = await sql();
  if (!t.text) { await s`delete from od_thanks where couple = ${id} and day = ${t.day}::date and who = ${t.who}`; return true; }
  const r = await s`insert into od_thanks (couple, day, who, text, at) select ${id}, ${t.day}::date, ${t.who}, ${t.text}, ${t.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, day, who) do update set text = excluded.text, at = excluded.at returning who`;
  return r.length > 0;
}

// Cribbage: one game row per couple, with a version number so two phones can't both write
// from the same starting point (the second write is refused and that phone re-reads).
export async function getGame(id) {
  if (!hasDb) { if (!mem.couples.has(id)) return undefined; const g = mem.games.get(id); return g ? JSON.parse(JSON.stringify(g)) : null; }
  const s = await sql();
  const c = await s`select 1 from od_couples where id = ${id}`; if (!c.length) return undefined;
  const r = await s`select state, v, seen_a, seen_b from od_games where couple = ${id}`;
  return r.length ? { state: r[0].state, v: r[0].v, seen: { a: Number(r[0].seen_a), b: Number(r[0].seen_b) } } : null;
}
// v = the version the move was made against (0 for "no game yet"); returns the new version, or 0 when someone else got there first
export async function putGame(id, state, v) {
  if (!hasDb) {
    const g = mem.games.get(id); if ((g ? g.v : 0) !== v) return 0;
    mem.games.set(id, { state: JSON.parse(JSON.stringify(state)), v: v + 1, seen: g ? g.seen : { a: 0, b: 0 } }); return v + 1;
  }
  const s = await sql();
  if (v === 0) {
    const r = await s`insert into od_games (couple, state, v) values (${id}, ${JSON.stringify(state)}::jsonb, 1) on conflict (couple) do nothing returning v`;
    return r.length ? 1 : 0;
  }
  const r = await s`update od_games set state = ${JSON.stringify(state)}::jsonb, v = v + 1 where couple = ${id} and v = ${v} returning v`;
  return r.length ? r[0].v : 0;
}
export async function seeGame(id, who, at) {
  if (!hasDb) { const g = mem.games.get(id); if (g) g.seen[who] = at; return; }
  const s = await sql();
  if (who === 'a') await s`update od_games set seen_a = ${at} where couple = ${id}`;
  else await s`update od_games set seen_b = ${at} where couple = ${id}`;
}
