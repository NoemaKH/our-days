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
    await s`create table if not exists od_pages (couple text not null references od_couples(id) on delete cascade, page int not null, opened bigint not null default 0, turned bigint not null default 0, by char(1) not null default '', primary key (couple, page))`;
    await s`create table if not exists od_strokes (couple text not null references od_couples(id) on delete cascade, page int not null, id text not null, who char(1) not null, color text not null, w smallint not null, pts text not null, dur int not null default 0, at bigint not null, gone boolean not null default false, primary key (couple, page, id))`;
    await s`create table if not exists od_keys (name text primary key, value jsonb not null)`;
    await s`create table if not exists od_push (endpoint text primary key, couple text not null references od_couples(id) on delete cascade, who char(1) not null, p256dh text not null, auth text not null, told text not null default '', at bigint not null)`;
    await s`alter table od_push add column if not exists turns boolean not null default true`;
    await s`alter table od_push add column if not exists asks boolean not null default false`;
    await s`alter table od_push add column if not exists asked text not null default ''`;
    await s`create table if not exists od_answers (couple text not null references od_couples(id) on delete cascade, day date not null, who char(1) not null, q text not null, text text not null, at bigint not null, primary key (couple, day, who))`;
    await s`create table if not exists od_reacts (couple text not null references od_couples(id) on delete cascade, target text not null, who char(1) not null, kind text not null, at bigint not null, primary key (couple, target, who))`;
    await s`create table if not exists od_pets (couple text not null references od_couples(id) on delete cascade, day date not null, who char(1) not null, img text not null, thumb text not null, caption text not null default '', w int not null default 0, h int not null default 0, at bigint not null, primary key (couple, day, who))`;
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return s;
}

const mem = { answers: new Map(), keys: new Map(), push: new Map(), reacts: new Map(), pages: new Map(), strokes: new Map(), pets: new Map(), games: new Map(), couples: new Map(), marks: new Map(), touches: new Map(), letters: new Map(), holds: new Map(), thanks: new Map() };

export async function createCouple(id, settings) {
  if (!hasDb) { mem.couples.set(id, settings); return; }
  const s = await sql();
  await s`insert into od_couples (id, settings) values (${id}, ${JSON.stringify(settings)}::jsonb)`;
}

export async function getCouple(id) {
  if (!hasDb) {
    if (!mem.couples.has(id)) return null;
    const mine = (m) => [...m.values()].filter((x) => x.couple === id).map(({ couple, ...r }) => r);
    return { settings: mem.couples.get(id), reacts: mine(mem.reacts), marks: mine(mem.marks), touches: mine(mem.touches), letters: mine(mem.letters), thanks: mine(mem.thanks), answers: mine(mem.answers) };
  }
  const s = await sql();
  const c = await s`select settings from od_couples where id = ${id}`;
  if (!c.length) return null;
  const marks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, path, dir, note, at, dur from od_marks where couple = ${id}`;
  const touches = await s`select who, at, kind from od_touches where couple = ${id}`;
  const thanks = await s`select to_char(day, 'YYYY-MM-DD') as day, who, text, at from od_thanks where couple = ${id}`;
  const letters = await s`select who, to_char(opens, 'YYYY-MM-DD') as opens, tz, body, at from od_letters where couple = ${id}`;
  const reacts = (await s`select target, who, kind, at from od_reacts where couple = ${id}`).map((r) => ({ target: r.target, who: r.who.trim(), kind: r.kind, at: Number(r.at) }));
  const answers = await s`select to_char(day, 'YYYY-MM-DD') as day, who, q, text, at from od_answers where couple = ${id}`;
  return { settings: c[0].settings, reacts, marks, touches, letters, thanks, answers };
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

// An answer to the day's shared question, kept with the question it answers.
export async function putAnswer(id, x) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; mem.answers.set(`${id}|${x.day}|${x.who}`, { couple: id, ...x }); return true; }
  const s = await sql();
  const r = await s`insert into od_answers (couple, day, who, q, text, at) select ${id}, ${x.day}::date, ${x.who}, ${x.q}, ${x.text}, ${x.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, day, who) do update set q = excluded.q, text = excluded.text, at = excluded.at returning day`;
  return r.length > 0;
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

// A secret the server makes once for itself. Two servers starting together agree on whichever was written first.
export async function keepKey(name, make) {
  if (!hasDb) { if (!mem.keys.has(name)) mem.keys.set(name, make()); return mem.keys.get(name); }
  const s = await sql(); let r = await s`select value from od_keys where name = ${name}`;
  if (!r.length) { await s`insert into od_keys (name, value) values (${name}, ${JSON.stringify(make())}::jsonb) on conflict (name) do nothing`; r = await s`select value from od_keys where name = ${name}`; }
  return r[0].value;
}
// Phones that asked for notices. One row per phone (its push endpoint); at most six per person.
// kinds: turns = cribbage turns, asks = the partner answered today's question. asked = the last day it was told of.
export async function putPush(id, who, sub, at, kinds = { turns: true, asks: false }) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; const was = mem.push.get(sub.endpoint), same = was && was.couple === id && was.who === who; mem.push.set(sub.endpoint, { ...sub, couple: id, who, told: same ? was.told : '', asked: same ? was.asked : '', at, ...kinds }); return true; }
  const s = await sql();
  if (!(await s`select 1 from od_couples where id = ${id}`).length) return false;
  await s`insert into od_push (endpoint, couple, who, p256dh, auth, at, turns, asks) values (${sub.endpoint}, ${id}, ${who}, ${sub.p256dh}, ${sub.auth}, ${at}, ${kinds.turns}, ${kinds.asks}) on conflict (endpoint) do update set told = case when od_push.couple = excluded.couple and od_push.who = excluded.who then od_push.told else '' end, asked = case when od_push.couple = excluded.couple and od_push.who = excluded.who then od_push.asked else '' end, turns = excluded.turns, asks = excluded.asks, couple = excluded.couple, who = excluded.who, p256dh = excluded.p256dh, auth = excluded.auth, at = excluded.at`;
  await s`delete from od_push where couple = ${id} and who = ${who} and endpoint not in (select endpoint from od_push where couple = ${id} and who = ${who} order by at desc limit 6)`;
  return true;
}
export async function getPush(id, who) {
  if (!hasDb) return [...mem.push.values()].filter((p) => p.couple === id && p.who === who).map((p) => ({ ...p }));
  const s = await sql();
  return s`select endpoint, p256dh, auth, told, turns, asks from od_push where couple = ${id} and who = ${who}`;
}
// Take the phones still to be told about this day's answer, marking them told in the same step, so two saves
// arriving together can't send two notices.
export async function claimAsks(id, who, day) {
  if (!hasDb) { const due = [...mem.push.values()].filter((p) => p.couple === id && p.who === who && p.asks && p.asked !== day); for (const p of due) p.asked = day; return due.map((p) => ({ ...p })); }
  const s = await sql();
  return s`update od_push set asked = ${day} where couple = ${id} and who = ${who} and asks and asked <> ${day} returning endpoint, p256dh, auth`;
}
export async function dropPush(id, endpoints) {
  for (const e of endpoints) {
    if (!hasDb) { const p = mem.push.get(e); if (p && p.couple === id) mem.push.delete(e); continue; }
    const s = await sql(); await s`delete from od_push where endpoint = ${e} and couple = ${id}`;
  }
}
export async function toldPush(id, who, told) {
  if (!hasDb) { for (const p of mem.push.values()) if (p.couple === id && p.who === who) p.told = told; return; }
  const s = await sql(); await s`update od_push set told = ${told} where couple = ${id} and who = ${who}`;
}

// The sketchbook: a shared doodle page (strokes are added one at a time and never edited,
// only marked gone by the one who drew them) and the pet love book (one photo each a day).
const exists = async (s, id) => (await s`select 1 from od_couples where id = ${id}`).length > 0;
// every page so far, oldest first; page 1 is open from the start without a row
export async function getPages(id) {
  if (!hasDb) {
    if (!mem.couples.has(id)) return undefined;
    const rows = [...mem.pages.values()].filter((p) => p.couple === id).map(({ couple, ...p }) => ({ ...p }));
    return fillPages(rows, [...mem.strokes.values()].filter((x) => x.couple === id && !x.gone));
  }
  const s = await sql();
  if (!(await exists(s, id))) return undefined;
  const rows = await s`select page, opened, turned, by from od_pages where couple = ${id}`;
  const counts = await s`select page, count(*)::int as n, coalesce(sum(length(pts)), 0)::int as size from od_strokes where couple = ${id} and not gone group by page`;
  return fillPages(rows.map((r) => ({ page: r.page, opened: Number(r.opened), turned: Number(r.turned), by: r.by.trim() })), null, counts);
}
function fillPages(rows, strokes, counts) {
  const n = {}, size = {};
  if (counts) for (const c of counts) { n[c.page] = c.n; size[c.page] = c.size; }
  else for (const x of strokes) { n[x.page] = (n[x.page] || 0) + 1; size[x.page] = (size[x.page] || 0) + x.pts.length; }
  const by = new Map(rows.map((r) => [r.page, r]));
  const top = Math.max(1, ...rows.map((r) => r.page));
  const out = [];
  for (let p = 1; p <= top; p++) { const r = by.get(p) || { page: p, opened: 0, turned: 0, by: '' }; out.push({ page: p, opened: r.opened, turned: r.turned, by: r.by, count: n[p] || 0, size: size[p] || 0 }); }
  return out;
}
export const currentPage = (pages) => { const open = pages.filter((p) => !p.turned); return open.length ? open[open.length - 1].page : pages.length + 1; };

// strokes on one page; with since, every row touched since then (gone ones too, so an undo travels)
export async function getStrokes(id, page, since = 0) {
  const shape = (x) => ({ id: x.id, who: x.who.trim ? x.who.trim() : x.who, color: x.color, w: Number(x.w), pts: x.pts, dur: Number(x.dur) || 0, at: Number(x.at), gone: !!x.gone });
  if (!hasDb) return [...mem.strokes.values()].filter((x) => x.couple === id && x.page === page && (since ? x.at >= since : !x.gone)).sort((a, b) => a.at - b.at).map(shape);
  const s = await sql();
  const r = since ? await s`select id, who, color, w, pts, dur, at, gone from od_strokes where couple = ${id} and page = ${page} and at >= ${since} order by at, id`
    : await s`select id, who, color, w, pts, dur, at, gone from od_strokes where couple = ${id} and page = ${page} and not gone order by at, id`;
  return r.map(shape);
}
// when each of you last drew on a page (strokes taken back don't count)
export async function lastDrawn(id, page) {
  const out = { a: 0, b: 0 };
  if (!hasDb) { for (const x of mem.strokes.values()) if (x.couple === id && x.page === page && !x.gone) out[x.who] = Math.max(out[x.who], x.at); return out; }
  const s = await sql();
  for (const r of await s`select who, max(at) as at from od_strokes where couple = ${id} and page = ${page} and not gone group by who`) out[r.who.trim()] = Number(r.at);
  return out;
}
export async function putStroke(id, x) {
  if (!hasDb) { const k = `${id}|${x.page}|${x.id}`; if (!mem.strokes.has(k)) mem.strokes.set(k, { couple: id, ...x, gone: false }); return true; }
  const s = await sql();
  await s`insert into od_strokes (couple, page, id, who, color, w, pts, dur, at) values (${id}, ${x.page}, ${x.id}, ${x.who}, ${x.color}, ${x.w}, ${x.pts}, ${x.dur}, ${x.at}) on conflict (couple, page, id) do nothing`;
  return true;
}
// only the one who drew a stroke can take it back
export async function goneStroke(id, page, sid, who, at) {
  if (!hasDb) { const x = mem.strokes.get(`${id}|${page}|${sid}`); if (!x || x.who !== who || x.gone) return false; x.gone = true; x.at = at; return true; }
  const s = await sql();
  const r = await s`update od_strokes set gone = true, at = ${at} where couple = ${id} and page = ${page} and id = ${sid} and who = ${who} and not gone returning id`;
  return r.length > 0;
}
// turning closes page n and opens n + 1; a second phone turning the same page at once changes nothing more
export async function turnPage(id, page, who, at) {
  if (!hasDb) {
    const k = `${id}|${page}`, r = mem.pages.get(k) || { couple: id, page, opened: 0, turned: 0, by: '' };
    if (!r.turned) { r.turned = at; r.by = who; mem.pages.set(k, r); }
    const k2 = `${id}|${page + 1}`; if (!mem.pages.has(k2)) mem.pages.set(k2, { couple: id, page: page + 1, opened: at, turned: 0, by: '' });
    return;
  }
  const s = await sql();
  await s`insert into od_pages (couple, page, opened, turned, by) values (${id}, ${page}, 0, ${at}, ${who}) on conflict (couple, page) do update set turned = excluded.turned, by = excluded.by where od_pages.turned = 0`;
  await s`insert into od_pages (couple, page, opened) values (${id}, ${page + 1}, ${at}) on conflict (couple, page) do nothing`;
}

export async function petMeta(id) {
  if (!hasDb) return [...mem.pets.values()].filter((p) => p.couple === id).map((p) => ({ day: p.day, who: p.who, caption: p.caption, at: p.at, w: p.w, h: p.h }));
  const s = await sql();
  const r = await s`select to_char(day, 'YYYY-MM-DD') as day, who, caption, at, w, h from od_pets where couple = ${id}`;
  return r.map((p) => ({ day: p.day, who: p.who.trim(), caption: p.caption, at: Number(p.at), w: p.w, h: p.h }));
}
// the pictures themselves, for the listed days: thumbnails, or the full photo
export async function petImages(id, days, full) {
  if (!hasDb) return [...mem.pets.values()].filter((p) => p.couple === id && days.includes(p.day)).map((p) => ({ day: p.day, who: p.who, at: p.at, src: full ? p.img : p.thumb }));
  const s = await sql();
  const r = full ? await s`select to_char(day, 'YYYY-MM-DD') as day, who, at, img as src from od_pets where couple = ${id} and to_char(day, 'YYYY-MM-DD') = any(string_to_array(${days.join(',')}, ','))`
    : await s`select to_char(day, 'YYYY-MM-DD') as day, who, at, thumb as src from od_pets where couple = ${id} and to_char(day, 'YYYY-MM-DD') = any(string_to_array(${days.join(',')}, ','))`;
  return r.map((p) => ({ day: p.day, who: p.who.trim(), at: Number(p.at), src: p.src }));
}
// a new photo, or (img left out) a new caption for the photo already there
export async function putPet(id, p) {
  if (!hasDb) {
    if (!mem.couples.has(id)) return false;
    const k = `${id}|${p.day}|${p.who}`, old = mem.pets.get(k);
    if (!p.img) { if (!old) return false; old.caption = p.caption; return true; }
    mem.pets.set(k, { couple: id, ...p }); return true;
  }
  const s = await sql();
  if (!p.img) { const r = await s`update od_pets set caption = ${p.caption} where couple = ${id} and day = ${p.day}::date and who = ${p.who} returning who`; return r.length > 0; }
  const r = await s`insert into od_pets (couple, day, who, img, thumb, caption, w, h, at) select ${id}, ${p.day}::date, ${p.who}, ${p.img}, ${p.thumb}, ${p.caption}, ${p.w}, ${p.h}, ${p.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, day, who) do update set img = excluded.img, thumb = excluded.thumb, caption = excluded.caption, w = excluded.w, h = excluded.h, at = excluded.at returning who`;
  return r.length > 0;
}
export async function deletePet(id, day, who) {
  if (!hasDb) { mem.pets.delete(`${id}|${day}|${who}`); return true; }
  const s = await sql();
  await s`delete from od_pets where couple = ${id} and day = ${day}::date and who = ${who}`;
  return true;
}

// a sticker one of you leaves on the other's photo or on a doodle page (kind '' takes it off)
export async function putReact(id, r) {
  if (!hasDb) { if (!mem.couples.has(id)) return false; const k = `${id}|${r.target}|${r.who}`; if (r.kind) mem.reacts.set(k, { couple: id, ...r }); else mem.reacts.delete(k); return true; }
  const s = await sql();
  if (!r.kind) { await s`delete from od_reacts where couple = ${id} and target = ${r.target} and who = ${r.who}`; return true; }
  const q = await s`insert into od_reacts (couple, target, who, kind, at) select ${id}, ${r.target}, ${r.who}, ${r.kind}, ${r.at} where exists (select 1 from od_couples where id = ${id})
    on conflict (couple, target, who) do update set kind = excluded.kind, at = excluded.at returning who`;
  return q.length > 0;
}
