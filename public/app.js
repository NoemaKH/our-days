// Our days: client. Plain JS, no build step. Content comes from /days.js (window.OUR_DAYS).
{
const C = window.OUR_DAYS;
const $ = (s) => document.querySelector(s);
const two = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const dnum = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const okKey = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k);
const okPath = (p) => typeof p === 'string' && /^(\d{1,3},\d{1,3} ?){2,40}$/.test(p.trim());
const long = (d) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const DEF = { a: '12,12 88,88', b: '88,12 12,88' };
const CORNERS = { a: 'top left to bottom right', b: 'top right to bottom left' };
const BASIS = { research: 'Peer-reviewed research or scholarship', clinical: 'Clinical writing', text: 'Classic text', tradition: 'Belief tradition, cited from its own texts, not established fact' };
const KIND = { cosmos: 'Look up · about a minute', art: 'Look · about a minute', poem: 'Read · under two minutes', music: 'Listen · about two minutes', video: 'Watch · about two minutes' };
const OPEN = { cosmos: 'See it', art: 'See it', poem: 'Read it', music: 'Listen', video: 'Watch' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LS_C = 'ourdays.couple', LS_LOCAL = 'ourdays.local', LS_OPEN = 'ourdays.opened', LS_SEEN = 'ourdays.seenLines', LS_BEAT = 'ourdays.seenBeat', LS_LET = 'ourdays.seenLetters', LS_THX = 'ourdays.seenThanks';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

let today, tkey;
function setToday() { const n = new Date(); today = new Date(n.getFullYear(), n.getMonth(), n.getDate()); tkey = key(today); }
setToday();

let couple = store.get(LS_C);            // {code, who:'a'|'b', local?:true}
let settings = null, marks = {};         // marks[day][who] = {path, dir, note, at}
let shared = false, sel = tkey, view = null, pts = null, pollT = null;
let openedDay = store.get(LS_OPEN) || '';
let touches = {}, touchKinds = {}, thanks = {}, answers = {}, letters = [], writing = null, reading = null, lastBeat = 0, drawT0 = 0;
const seenLines = store.get(LS_SEEN) || {};      // day -> partner mark time already replayed

const me = () => (couple && couple.who) || 'a';
const them = () => (me() === 'a' ? 'b' : 'a');
const nm = (w) => (settings && settings.names && settings.names[w]) || (w === me() ? 'You' : 'Your person');
const inviteUrl = () => `${location.origin}/#join-${couple.code}`;
const meUrl = () => `${location.origin}/#me-${couple.who}-${couple.code}`;

// ---------- api ----------
async function api(method, body) {
  const r = await fetch('/api/couple', { method, headers: { 'content-type': 'application/json', ...(couple && couple.code ? { 'x-couple': couple.code } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const e = new Error('api ' + r.status); e.status = r.status; try { const j = await r.json(); if (j && j.error === 'page full') e.page = 'full'; } catch (er) {} throw e; }
  return r.json();
}
function cleanMark(v) { return { path: okPath(v.path) ? v.path.trim() : '', dir: v.dir === 'a' || v.dir === 'b' ? v.dir : '', note: String(v.note || '').slice(0, 2000), at: Number(v.at) || 0, dur: Math.max(0, Math.min(20000, Number(v.dur) || 0)) }; }
let settingsPending = 0; // a save in flight: a refresh must not put the old settings back
let birthDirty = false;   // typed into the birth form and not yet saved
function absorb(state) {
  if (!settingsPending) settings = state.settings; shared = !!state.shared;
  const next = {};
  for (const m of state.marks || []) if (okKey(m.day) && (m.who === 'a' || m.who === 'b')) (next[m.day] ??= {})[m.who] = cleanMark(m);
  // keep a note being typed from being overwritten by a poll
  const ta = $('#note');
  if (document.activeElement === ta && marks[sel] && marks[sel][me()] && next[sel] && next[sel][me()]) next[sel][me()].note = marks[sel][me()].note;
  marks = next;
  touches = state.touches && typeof state.touches === 'object' ? state.touches : {};
  touchKinds = state.touchKinds && typeof state.touchKinds === 'object' ? state.touchKinds : {};
  const nt = {};
  for (const t of Array.isArray(state.thanks) ? state.thanks : []) if (okKey(t.day) && (t.who === 'a' || t.who === 'b')) (nt[t.day] ??= {})[t.who] = { text: String(t.text || '').slice(0, 280), at: Number(t.at) || 0 };
  // keep an appreciation being typed from being overwritten by a poll
  if (document.activeElement === $('#thanksIn') && thanks[sel] && thanks[sel][me()]) (nt[sel] ??= {})[me()] = thanks[sel][me()];
  thanks = nt; const na = {};
  for (const x of Array.isArray(state.answers) ? state.answers : []) if (okKey(x.day) && (x.who === 'a' || x.who === 'b')) (na[x.day] ??= {})[x.who] = { q: String(x.q || '').slice(0, 200), text: String(x.text || '').slice(0, 1000), at: Number(x.at) || 0 };
  answers = na;
  letters = Array.isArray(state.letters) ? state.letters.filter((l) => l && okKey(l.opens) && (l.who === 'a' || l.who === 'b')) : [];
  const gb = state.game && typeof state.game === 'object' ? state.game : null;
  if (gb && gb.v !== gameBriefV) {
    const nudge = gameBriefV >= 0 && gb.needs && gb.needs[me()] && typeof face !== 'undefined' && face !== 'play';
    gameBrief = gb; gameBriefV = gb.v;
    if (nudge) setTimeout(() => toast(gb.phase === 'show' ? `The cribbage hand is counted, and it's your deal.` : gb.phase === 'done' ? `${gb.winner === me() ? 'You won' : nm(them()) + ' won'} the cribbage game. Play again?` : `Your move in cribbage. ${nm(them())} is waiting at the table.`), 300);
    if (typeof face !== 'undefined' && face === 'play' && gb.v !== PLAY.v) gameGet().then((j) => takeGame(j)).catch(() => {});
  } else if (!gb) { gameBrief = null; gameBriefV = 0; }
  skAbsorb(state);
}
async function load() {
  if (couple.local) { const l = store.get(LS_LOCAL) || {}; settings = l.settings; marks = l.marks || {}; shared = false; return; }
  absorb(await api('GET'));
}
function saveLocal() { store.set(LS_LOCAL, { settings, marks }); }

// ---------- content ----------
const dayNo = (k) => (settings ? dnum(parse(k)) - dnum(parse(settings.start)) + 1 : 0);
const inJourney = (k) => { const n = dayNo(k); return n >= 1 && n <= 99; };
function specialOf(k) {
  if (!settings) return null; const md = k.slice(5);
  const d = (settings.dates || []).find((x) => x.md === md);
  return d || null;
}
function contentOf(k) {
  const sp = specialOf(k);
  const n = dayNo(k), day = n >= 1 && n <= 99 ? C.days[n - 1] : null;
  if (sp && C.special[sp.kind]) return day ? { ...day, sp, spc: C.special[sp.kind] } : { ...C.special[sp.kind], sp };
  return day;
}
// prompts name the other person, never a pronoun: "{them}" becomes their name on each phone
const fillName = (t) => String(t || '').replace(/\{them\}/g, nm(them()));
const promptText = (p, sp) => fillName(sp && sp.kind === 'birthday' && sp.who === me() && p.self ? p.self : p.text);
function spLabel(sp) {
  if (sp.kind === 'anniversary') return 'Happy anniversary, you two.';
  const who = sp.who === me() ? 'your' : `${nm(sp.who)}'s`;
  return sp.who === me() ? 'Happy birthday to you.' : `It's ${who} birthday.`;
}

// ---------- marks ----------
const mine = (k) => !!(marks[k] && marks[k][me()]);
const theirs = (k) => !!(marks[k] && marks[k][them()]);
const lineOf = (v, fb) => v.path || DEF[v.dir || fb];
const need = (k) => (theirs(k) ? ((marks[k][them()].dir || 'b') === 'a' ? 'b' : 'a') : '');

// ---------- render ----------
function renderHeader() {
  const n = dayNo(tkey), dl = $('#dayline'); dl.textContent = '';
  if (n < 1) { const b = document.createElement('b'); b.textContent = 1 - n; dl.append(b, 1 - n === 1 ? ' day until day one.' : ' days until day one.'); }
  else if (n > 99) dl.textContent = 'All ninety-nine days, done together.';
  else { const b = document.createElement('b'); b.textContent = `Day ${n}`; dl.append(b, ' of 99'); }
  // next special day within the journey
  let nx = null;
  for (let i = 1; i <= 400 && settings; i++) { const d = new Date(today); d.setDate(d.getDate() + i); const sp = specialOf(key(d)); if (sp) { nx = { i, sp }; break; } }
  const ne = $('#next');
  if (nx && nx.i > 0) { ne.hidden = false; const what = nx.sp.kind === 'anniversary' ? 'your anniversary' : (nx.sp.who === me() ? 'your birthday' : `${nm(nx.sp.who)}'s birthday`); ne.textContent = `${nx.i} ${nx.i === 1 ? 'day' : 'days'} until ${what}.`; }
  else ne.hidden = true;
}

function renderGrid() {
  const y = view.getFullYear(), m = view.getMonth();
  $('#month').textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const s = parse(settings.start), e = new Date(s); e.setDate(e.getDate() + 98);
  $('#prev').disabled = y * 12 + m <= s.getFullYear() * 12 + s.getMonth();
  $('#next2').disabled = y * 12 + m >= e.getFullYear() * 12 + e.getMonth();
  const first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
  let h = ''; const qm = moonQuarters();
  for (let i = 0; i < first; i++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, m, d), k = key(dt), a = mine(k), b = theirs(k), fut = dt > today, inj = inJourney(k);
    const c = ['day', a && b && 'both', fut && 'fut', !inj && 'out', inj && specialOf(k) && 'spec', k === tkey && 'today', k === tkey && b && !a && 'wait', k === sel && 'sel'].filter(Boolean).join(' ');
    const lab = long(dt) + (inj ? `, day ${dayNo(k)}` : ', outside your 99 days') + (a && b ? ', crossed off by you both' : a ? ', your half drawn' : b ? ', their half drawn' : '');
    let lines = '';
    if (b) lines += `<polyline class="t" points="${lineOf(marks[k][them()], 'b')}"/>`;
    if (a) lines += `<polyline class="m" points="${lineOf(marks[k][me()], 'a')}"/>`;
    const mq = inj ? qm[k] : '', mqh = mq === 'full' || mq === 'new' ? `<i class="mq ${mq}"></i>` : '';
    h += `<button class="${c}" data-k="${k}" aria-label="${lab}${mqh ? `, ${mq} moon` : ''}"${inj ? '' : ' disabled'}><svg viewBox="0 0 100 100" aria-hidden="true">${lines}</svg><span class="n">${d}</span>${mqh}</button>`;
  }
  $('#grid').innerHTML = h;
  let tog = 0, mineN = 0, due = 0;
  for (let i = 0; i < 99; i++) { const d = new Date(s); d.setDate(d.getDate() + i); const k = key(d); if (d <= today) due++; if (mine(k)) mineN++; if (mine(k) && theirs(k)) tog++; }
  $('#progb').style.width = (tog / 99 * 100) + '%';
  $('#progt').textContent = `${tog} of 99 crossed off together · ${mineN} of ${due} by you`;
  $('#sTog').textContent = tog;
  const both = (k) => mine(k) && theirs(k);
  let st = 0, d = new Date(today); if (!both(key(d))) d.setDate(d.getDate() - 1);
  while (both(key(d)) && inJourney(key(d))) { st++; d.setDate(d.getDate() - 1); }
  $('#sStreak').textContent = st;
  $('#sLeft').textContent = Math.max(0, Math.min(99, 99 - Math.max(0, dayNo(tkey))));
}

function renderContent() {
  const dt = parse(sel), fut = dt > today, c = contentOf(sel), n = dayNo(sel);
  const veiled = sel === tkey && openedDay !== tkey && !mine(sel);
  $('#dlabel').textContent = (sel === tkey ? 'Today' : long(dt)) + (n >= 1 && n <= 99 ? ` · day ${n} of 99` : '');
  const bn = $('#banner'); bn.hidden = !(c && c.sp); if (c && c.sp) bn.textContent = spLabel(c.sp);
  const q = $('#quote'), ci = $('#cite'); ci.textContent = '';
  const showAll = c && !fut && !veiled;
  if (!c) { q.className = 'lock'; q.textContent = 'This day sits outside your ninety-nine.'; }
  else if (fut) { q.className = 'lock'; q.textContent = `These words open on ${dt.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. Something to look forward to.`; }
  else if (veiled) { q.className = 'lock'; q.textContent = 'Today\'s words are waiting for you.'; }
  else { q.className = ''; q.textContent = c.q.t; const b = document.createElement('b'); b.textContent = c.q.a; ci.append('— ', b); if (c.q.s) ci.append(', ' + c.q.s); }
  $('#open').hidden = !veiled; $('#seal').hidden = !veiled;
  $('#promptCard').hidden = !showAll; $('#mediaCard').hidden = !showAll;
  const spc = showAll && c.spc; $('#specialCard').hidden = !spc;
  if (spc) {
    $('#spTheme').textContent = spc.p.theme; $('#spQuote').textContent = spc.q.t;
    $('#spCite').textContent = `— ${spc.q.a}${spc.q.s ? ', ' + spc.q.s : ''}`;
    $('#spText').textContent = promptText(spc.p, c.sp); $('#spBasis').textContent = 'Source: ' + spc.p.source;
  }
  if (showAll) {
    $('#theme').textContent = c.p.theme; $('#ptext').textContent = promptText(c.p, c.spc ? null : c.sp);
    const bs = $('#basis'); bs.textContent = ''; const b = document.createElement('b'); b.textContent = BASIS[c.p.basis] || ''; bs.append(b, '. Source: ' + c.p.source);
    $('#mkind').textContent = KIND[c.m.kind] || 'Take a minute';
    $('#mlink').textContent = OPEN[c.m.kind] || 'Open it';
    $('#mtitle').textContent = c.m.title; $('#mby').textContent = c.m.by; $('#mnote').textContent = c.m.note;
    const l = $('#mlink'); if (/^https:\/\//.test(c.m.url)) { l.href = c.m.url; l.hidden = false; } else l.hidden = true;
  }
  renderPad(); renderNotes(); renderSky();
}

function renderPad() {
  const dt = parse(sel), fut = dt > today, a = mine(sel), b = theirs(sel), nd = need(sel), inj = inJourney(sel);
  const p = $('#pad'); p.classList.toggle('off', fut || a || !inj);
  let h = `<text x="50" y="50" text-anchor="middle" dominant-baseline="central">${dt.getDate()}</text>`;
  if (!fut && !a && inj) h += `<polyline class="guide" points="${DEF[nd || 'a']}"/>`;
  if (b) h += `<polyline class="t" id="theirLine" points="${lineOf(marks[sel][them()], 'b')}"/>`;
  if (a) h += `<polyline class="m" points="${lineOf(marks[sel][me()], 'a')}"/>`;
  if (pts && pts.length > 1) h += `<polyline class="live" points="${pts.map((q) => q.map(Math.round).join(',')).join(' ')}"/>`;
  p.innerHTML = h;
  let replaying = false;
  if (b && !pts && !fut) {
    const tm = marks[sel][them()];
    if (seenLines[sel + them()] !== tm.at && onScreen(p)) { seenLines[sel + them()] = tm.at; store.set(LS_SEEN, seenLines); replaying = replay(tm); }
  }
  $('#replay').hidden = !b || fut || calm.matches;
  if (!pts && replaying) { const hn = $('#hint'); hn.className = ''; hn.textContent = `${nm(them())}'s line, drawn the way they drew it.`; }
  else if (!pts) {
    const hn = $('#hint'); hn.className = '';
    hn.textContent = !inj ? 'Only your ninety-nine days can be crossed off.' : fut ? 'This day opens later. You can draw on it then.' : a ? (b ? 'Your X is complete.' : 'Your half is drawn. Their line will meet yours.') : b ? `${nm(them())} drew their half. Draw yours across it, ${CORNERS[nd]}.` : 'Draw your half of the X, corner to corner.';
  }
  $('#erase').hidden = !a || fut;
}

const onScreen = (el) => { const r = el.getBoundingClientRect(); return !document.hidden && r.top < innerHeight - r.height * 0.4 && r.bottom > r.height * 0.4; };
// When the pad scrolls into view with an unseen partner line, play it then.
if ('IntersectionObserver' in window) new IntersectionObserver((es) => {
  if (!es.some((e) => e.isIntersecting) || pts || !settings || !theirs(sel)) return;
  if (seenLines[sel + them()] !== marks[sel][them()].at) renderPad();
}, { threshold: 0.6 }).observe($('#pad'));
// Replays the partner's stroke at the speed their finger moved (stored as dur, in ms).
function replay(tm) {
  const el = $('#theirLine'); if (!el || calm.matches || document.hidden || typeof el.getTotalLength !== 'function') return false;
  const len = el.getTotalLength(), ms = Math.max(350, Math.min(4000, tm.dur || 900));
  el.style.strokeDasharray = len; el.style.strokeDashoffset = len; el.getBoundingClientRect();
  el.style.transition = `stroke-dashoffset ${ms}ms linear`; el.style.strokeDashoffset = 0;
  return true;
}

// ---------- the day's shared question: its own box, its own answers, kept with the day ----------
const LS_ASK = 'ourdays.askDraft'; let askEdit = false;
function askNow(k) {
  const A = answers[k] || {}, m = A[me()], o = A[them()], live = k === tkey && inJourney(k);
  let t = null; if (live && SKY) try { t = todayForUs(); } catch (e) {}
  const q = (m && m.q) || (o && o.q) || (t && t.q) || '', T = nm(them());
  return { q, m, o, live, why: t && t.q === q ? todayWords(t) : null, say: o && !m && live ? `${T} has answered. It opens when you share yours.` : m && !o && live ? `${T} hasn't answered yet.` : '' };
}
function renderAskDay() {
  const x = askNow(sel), T = nm(them()), box = live => live && !couple.local && (!x.m || askEdit); $('#askDay').hidden = !x.q; if (!x.q) return;
  $('#askDayK').textContent = x.live ? 'Ask each other today' : 'You asked each other'; $('#askDayQ').textContent = x.q; const w = $('#askDayWhy'); w.hidden = !x.why; w.textContent = '';
  if (x.why) for (const [h, t] of [['Today\'s sky', [x.why.title, x.why.when && x.why.when[0].toLowerCase() + x.why.when.slice(1)].filter(Boolean).join(', ') + '.'], ['How it\'s read', x.why.text.replace(/^The tradition reads (it|this) as /, (m) => '').replace(/^./, (c) => c.toUpperCase())], ['Why it counts', x.why.why]]) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = h + ': '; p.append(b, t); w.append(p); }
  const open = box(x.live), ta = $('#askIn'), d = store.get(LS_ASK) || {}; $('#askBox').hidden = !open;
  if (open && document.activeElement !== ta) {
    // a draft stays on this phone until it is shared; an answer already written in today's note is offered here to share
    const n = (marks[tkey] && marks[tkey][me()] && marks[tkey][me()].note) || '', i = n.indexOf(x.q);
    ta.value = d.day === tkey && d.q === x.q ? d.text : x.m ? x.m.text : i >= 0 ? n.slice(i + x.q.length).trim().slice(0, 1000) : '';
  }
  $('#askShare').textContent = x.m ? 'Save my answer' : `Share with ${T}`;
  $('#askMine').hidden = !x.m || open; $('#askMineT').textContent = x.m ? x.m.text : ''; $('#askEdit').hidden = !x.live;
  const theirsOpen = x.o && (x.m || !x.live); $('#askTheirs').hidden = !theirsOpen; $('#askTheirsBy').textContent = `${T}'s answer`; $('#askTheirsT').textContent = theirsOpen ? x.o.text : '';
  $('#askDayS').textContent = x.say; $('#askDayS').hidden = !x.say;
}
$('#askIn').addEventListener('input', () => { store.set(LS_ASK, { day: tkey, q: $('#askDayQ').textContent, text: $('#askIn').value.slice(0, 1000) }); });
$('#askEdit').addEventListener('click', () => { askEdit = true; renderAskDay(); $('#askIn').focus(); });
$('#askShare').addEventListener('click', async () => {
  const b = $('#askShare'), k = tkey, q = $('#askDayQ').textContent, text = $('#askIn').value.trim().slice(0, 1000), first = !(answers[k] && answers[k][me()]);
  if (!text) { $('#askIn').focus(); toast('Write your answer first.'); return; }
  b.disabled = true;
  try {
    await api('POST', { action: 'answer', day: k, who: me(), q, text });
    (answers[k] ??= {})[me()] = { q, text, at: Date.now() }; store.del(LS_ASK); askEdit = false; $('#askIn').blur(); render(); buzz(12); toast(first ? `Shared with ${nm(them())}.` : 'Saved.');
  } catch (e) { toast('That didn\'t go through. Your words are still here; try again in a moment.'); }
  b.disabled = false;
});
function goAsk() {
  const here = face === 'day'; if (sel !== tkey) select(tkey, true); turn('day');
  setTimeout(() => { $('#askDay').scrollIntoView({ block: 'center' }); if (!$('#askBox').hidden) $('#askIn').focus({ preventScroll: true }); }, calm.matches || here ? 60 : 620);
}
function renderNotes() {
  renderAskDay();
  const a = mine(sel), fut = parse(sel) > today;
  $('#notebox').hidden = fut || !a || !inJourney(sel);
  const ta = $('#note'); if (document.activeElement !== ta) ta.value = a ? (marks[sel][me()].note || '') : '';
  const t = $('#theirs'); t.textContent = '';
  if (!theirs(sel) || !marks[sel][them()].note) return;
  if (!a) { const p = document.createElement('p'); p.className = 'locked'; p.textContent = `${nm(them())} wrote a reflection. It opens when you draw your half.`; t.append(p); return; }
  const p = document.createElement('p'); p.className = 'theirnote'; const s = document.createElement('small'); s.textContent = `${nm(them())}'s reflection`; p.append(s, marks[sel][them()].note); t.append(p);
}

function renderSettings() {
  $('#shareBox').hidden = !!couple.local;
  if (!couple.local) { $('#setInv').value = inviteUrl(); $('#setMe').value = meUrl(); $('#setInvName').textContent = nm(them()); }
  $('#whoBox').hidden = !!couple.local; $('#whoAName').textContent = settings.names.a || 'Partner A'; $('#whoBName').textContent = settings.names.b || 'Partner B';
  $('#whoA').checked = me() === 'a'; $('#whoB').checked = me() === 'b';
  if (document.activeElement && document.activeElement.closest('#editForm')) return;
  const md = (who, kind) => { const d = (settings.dates || []).find((x) => x.kind === kind && (kind === 'anniversary' || x.who === who)); return d ? `${today.getFullYear()}-${d.md}` : ''; };
  $('#eMe').value = settings.names[me()] || ''; $('#eThem').value = settings.names[them()] || '';
  $('#eStart').value = settings.start; $('#eBdThem').value = md(them(), 'birthday'); $('#eBdMe').value = md(me(), 'birthday'); $('#eAnni').value = md('', 'anniversary');
}

// Redraws rebuild whole sections. Remember which ones are open (by face, chart tab and title)
// and put them back, so an update never closes what someone is reading.
const detKey = (d) => { const sm = d.querySelector(':scope > summary'), f = d.closest('.face'); return sm && f ? `${f.id}|${f.id === 'face-charts' ? chartTab : ''}|${((p) => (p ? p.querySelector(':scope > summary').textContent.trim() + '>' : ''))(d.parentElement.closest('details'))}${sm.textContent.trim()}` : ''; };
function render() {
  const keep = new Map(); for (const d of document.querySelectorAll('#app details')) { const k = detKey(d); if (k) keep.set(k, d.open); }
  draw();
  for (const d of document.querySelectorAll('#app details')) { const k = detKey(d); if (keep.has(k) && d.open !== keep.get(k)) d.open = keep.get(k); }
}
// Background refresh: skip it when nothing changed, and hold the reader's place when it did.
let lastSig = '';
async function refresh(force) {
  const st = await api('GET'), sig = JSON.stringify(Object.assign({}, st, { now: 0 }));
  if (sig === lastSig && !force) return; lastSig = sig;
  const y = window.scrollY; absorb(st); render();
  if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
}
function draw() { renderHeader(); renderGrid(); renderContent(); renderSettings(); renderPrint(); renderBeat(); renderThanks(); renderLetters(); renderCharts(); renderBirthForm(); if (typeof renderDots === 'function' && settings) renderDots(); }

function showSync() {
  const s = $('#sync'); s.hidden = false;
  s.textContent = couple.local ? 'Saved on this phone only. Sharing needs the app\'s database to be connected.' : shared ? 'Shared. Your lines and theirs meet here.' : 'Preview mode: this server has no database, so nothing is shared or kept.';
}

// ---------- feedback ----------
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
function burst(big) {
  buzz(big ? [18, 60, 28] : 18);
  if (calm.matches) return;
  if (big) bloom();
  const r = $('#pad').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, n = big ? 16 : 8;
  for (let i = 0; i < n; i++) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('class', 'fx');
    el.innerHTML = `<path fill="${i % 2 ? '#C99B4A' : '#14386B'}" d="M12 21c-6-4.6-9-7.7-9-11.2C3 7 5.1 5 7.6 5c1.8 0 3.3 1 4.4 2.6C13.1 6 14.6 5 16.4 5 18.9 5 21 7 21 9.8c0 3.5-3 6.6-9 11.2z"/>`;
    const ang = (i / n) * Math.PI * 2, dist = (big ? 120 : 80) + Math.random() * 40;
    el.style.left = (cx - 11) + 'px'; el.style.top = (cy - 11) + 'px';
    el.style.setProperty('--x', Math.cos(ang) * dist + 'px'); el.style.setProperty('--y', (Math.sin(ang) * dist - 40) + 'px'); el.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg');
    document.body.append(el); setTimeout(() => el.remove(), 1200);
  }
}

function bloom() {
  const r = $('#pad').getBoundingClientRect(), b = document.createElement('div'); b.className = 'bloom';
  b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top + r.height / 2) + 'px';
  document.body.append(b); setTimeout(() => b.remove(), 1800);
}

// ---------- writes ----------
async function writeMark(k) {
  const v = marks[k] && marks[k][me()];
  if (couple.local) { saveLocal(); return; }
  try { if (v) await api('POST', { action: 'mark', day: k, who: me(), ...v }); else await api('POST', { action: 'unmark', day: k, who: me() }); }
  catch (e) { $('#sync').hidden = false; $('#sync').textContent = 'That didn\'t save. Check your connection and try again.'; }
}
function markOpened() { openedDay = tkey; store.set(LS_OPEN, tkey); }
function commit(path, dir, dur = 0) {
  const k = sel, completes = theirs(k);
  (marks[k] ??= {})[me()] = { note: '', at: Date.now(), dir, path, dur };
  if (k === tkey) markOpened();
  pts = null; render(); burst(completes);
  toast(completes ? 'You two made an X. That\'s a day held together.' : k === tkey ? 'Your half is drawn. Today counts.' : 'Crossed off. Every day counts.');
  writeMark(k);
}
function erase() { const k = sel; if (!mine(k)) return; delete marks[k][me()]; render(); writeMark(k); }

// ---------- drawing ----------
const padEl = $('#pad');
const canDraw = () => inJourney(sel) && parse(sel) <= today && !mine(sel);
function pt(e) { const r = padEl.getBoundingClientRect(); return [Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)), Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100))]; }
function fail(msg) {
  const h = $('#hint'); h.className = 'err'; h.textContent = msg;
  padEl.classList.remove('no'); void padEl.getBoundingClientRect(); padEl.classList.add('no'); buzz([10, 40, 10]);
  setTimeout(() => { pts = null; renderPad(); h.className = 'err'; h.textContent = msg; }, 260);
}
function finish() {
  if (!pts) return; const s = pts[0], e = pts[pts.length - 1], dx = e[0] - s[0], dy = e[1] - s[1];
  if (pts.length < 4 || Math.abs(dx) < 45 || Math.abs(dy) < 45) { fail('Almost. Draw all the way across, corner to corner.'); return; }
  const dir = dx * dy > 0 ? 'a' : 'b', nd = need(sel);
  if (nd && dir !== nd) { fail(`They drew that way. Draw yours ${CORNERS[nd]} to make the X.`); return; }
  const step = Math.max(1, Math.ceil(pts.length / 24)), keep = pts.filter((q, i) => i % step === 0);
  if (keep[keep.length - 1] !== e) keep.push(e);
  commit(keep.map((q) => q.map(Math.round).join(',')).join(' '), dir, Math.round(performance.now() - drawT0));
}
padEl.addEventListener('pointerdown', (e) => { if (!canDraw()) return; e.preventDefault(); try { padEl.setPointerCapture(e.pointerId); } catch (x) {} pts = [pt(e)]; drawT0 = performance.now(); $('#hint').className = ''; $('#hint').textContent = 'Keep going…'; renderPad(); });
padEl.addEventListener('pointermove', (e) => { if (!pts) return; const p = pt(e), l = pts[pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.5) { pts.push(p); renderPad(); } });
padEl.addEventListener('pointerup', finish);
padEl.addEventListener('pointercancel', () => { pts = null; renderPad(); });
padEl.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && canDraw()) { e.preventDefault(); const d = need(sel) || 'a'; commit(DEF[d], d); } });

// ---------- notes ----------
let noteT = null;
function saveNote() { const k = sel; if (!mine(k)) return; const v = $('#note').value.slice(0, 2000); if (marks[k][me()].note === v) return; marks[k][me()].note = v; writeMark(k); }
$('#note').addEventListener('input', () => { clearTimeout(noteT); noteT = setTimeout(saveNote, 900); });
$('#note').addEventListener('blur', () => { clearTimeout(noteT); saveNote(); });

// ---------- navigation ----------
function select(k, quiet) {
  const go = () => { sel = k; const d = parse(k); view = new Date(d.getFullYear(), d.getMonth(), 1); pts = null; render(); };
  if (document.startViewTransition && !calm.matches && k !== sel && !quiet) document.startViewTransition(go); else go();
}
$('#grid').addEventListener('click', (e) => { const b = e.target.closest('.day'); if (!b || b.disabled) return; select(b.dataset.k, true); turn('day'); });
$('#prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderGrid(); });
$('#next2').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderGrid(); });
$('#open').addEventListener('click', () => {
  markOpened(); renderContent(); buzz(12);
  if (!calm.matches) for (const id of ['#quote', '#cite']) { const e = $(id); e.classList.remove('reveal'); void e.offsetWidth; e.classList.add('reveal'); }
});
$('#erase').addEventListener('click', erase);
$('#replay').addEventListener('click', () => { delete seenLines[sel + them()]; renderPad(); });
document.addEventListener('keydown', (e) => {
  if (!settings || (e.target.closest && e.target.closest('textarea,input,#pad'))) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const d = parse(sel); d.setDate(d.getDate() + (e.key === 'ArrowLeft' ? -1 : 1)); const k = key(d); if (!inJourney(k)) return;
  select(k); const b = document.querySelector(`.day[data-k="${k}"]`); b && b.focus();
});

// ---------- copy ----------
async function copy(inp, btn) { try { await navigator.clipboard.writeText(inp.value); btn.textContent = 'Copied'; } catch (e) { inp.select(); btn.textContent = 'Select and copy'; } setTimeout(() => { btn.textContent = 'Copy'; }, 2000); }
$('#copyInv').addEventListener('click', () => copy($('#invLink'), $('#copyInv')));
$('#copySetInv').addEventListener('click', () => copy($('#setInv'), $('#copySetInv')));
$('#copySetMe').addEventListener('click', () => copy($('#setMe'), $('#copySetMe')));

// ---------- the sky ----------
const SKY = window.OurSky;
let quarterMap = null, quarterFor = '';
function moonQuarters() {
  if (!SKY || !settings) return {};
  if (quarterFor !== settings.start) { const s = parse(settings.start); quarterMap = SKY.quarters(new Date(s.getFullYear(), s.getMonth(), s.getDate() - 35), new Date(s.getFullYear(), s.getMonth(), s.getDate() + 140)); quarterFor = settings.start; }
  return quarterMap;
}
function moonSvg(illum, waxing) {
  const r = 16, k = Math.max(0, Math.min(1, illum)), rx = Math.abs(1 - 2 * k) * r, sweep = k > 0.5 ? 1 : 0;
  const lit = k < 0.02 ? '' : k > 0.98 ? `<circle cx="20" cy="20" r="${r}" fill="#faf9f0"/>` : `<path d="M20 4A${r} ${r} 0 0 1 20 36A${rx.toFixed(2)} ${r} 0 0 ${sweep} 20 4Z" fill="#faf9f0"/>`;
  return `<circle cx="20" cy="20" r="${r + 1.5}" fill="#14386b"/><g${waxing ? '' : ' transform="matrix(-1 0 0 1 40 0)"'}>${lit}</g><circle cx="20" cy="20" r="${r}" fill="none" stroke="#9dbbdd" stroke-opacity=".5" stroke-width=".8"/>`;
}
function renderSky() {
  const card = $('#skyCard');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
  if (!SKY || !inJourney(sel)) { card.hidden = true; return; }
  let r; try {
    const ch = charts(), pos = (w) => (w === me() ? 'your' : `${nm(w)}'s`);
    const any = ch.a || ch.b, natal = any ? [] : (settings.dates || []).filter((d) => d.kind === 'birthday' && (d.who === 'a' || d.who === 'b')).map((d) => ({ who: d.who, md: d.md, pos: pos(d.who) }));
    r = SKY.day(parse(sel), natal);
    // the same transit as the daily note, in the same words; everything under it is the sky everyone shares
    const t = any && todayForUs(sel), w = t && t.hit && todayWords(t, sel), box = $('#skyNote'); box.hidden = !w; box.textContent = '';
    if (w) box.append(el('p', 'keye', sel === tkey ? 'Today, for you two' : 'That day, for you two'), el('h2', '', w.title), el('p', 'cite', w.when), el('p', '', w.text), el('p', 'twhy', w.why));
    $('#skyAlso').hidden = !w;
  } catch (e) { card.hidden = true; return; }
  card.hidden = false;
  $('#skyWhen').textContent = sel === tkey ? 'The sky tonight' : `The sky on ${parse(sel).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`;
  const pct = Math.round(r.moon.illum * 100);
  $('#moon').innerHTML = moonSvg(r.moon.illum, r.moon.waxing);
  $('#moon').setAttribute('aria-label', `${r.moon.name}, ${pct}% lit`);
  $('#moonName').textContent = r.moon.name;
  $('#moonSub').textContent = `${pct}% lit · Moon in ${r.moon.sign}`;
  const ec = $('#eclipse'); ec.hidden = !r.eclipse; ec.textContent = r.eclipse;
  const ul = $('#visible'); ul.textContent = '';
  if (!r.visible.length) { const li = document.createElement('li'); li.textContent = 'The bright planets sit close to the Sun tonight. The Moon is yours.'; ul.append(li); }
  for (const v of r.visible) { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = v.body; li.append(b, ' · ' + v.where); ul.append(li); }
  const t = $('#transits'); t.textContent = '';
  for (const x of r.transits) {
    const d = document.createElement('div'); d.className = 'tr';
    const b = document.createElement('b'); b.textContent = x.title; const p = document.createElement('p'); p.textContent = x.text; d.append(b, p);
    if (x.invite && $('#skyNote').hidden) { const i = document.createElement('p'); i.className = 'inv'; i.textContent = x.invite; d.append(i); }
    t.append(d);
  }
}

// ---------- charts ----------
let chartKey = '', chartCache = {}, chartTab = '';
function charts() {
  const b = (settings && settings.births) || {}, k = JSON.stringify(b);
  if (k !== chartKey && SKY) { chartKey = k; chartCache = {}; try { for (const w of ['a', 'b']) if (b[w]) chartCache[w] = SKY.chart(b[w]); if (chartCache.a && chartCache.b) chartCache.comp = SKY.composite(chartCache.a, chartCache.b); } catch (e) { chartCache = {}; } }
  return chartCache;
}
const VS = '\uFE0E', SIGN_G = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const PG = (k) => (SKY.GLYPH[k] ? SKY.GLYPH[k] + VS : k === 'Ascendant' ? 'AC' : 'MC');
// rings: [{pts, cls}], inner first; lines: [[lonA, lonB, cls]]. The Ascendant and Midheaven are drawn as axes,
// labelled outside the zodiac ring, never among the planets; crowded planets are spread apart with a leader line
// back to their true degree.
function spread(ls, minGap) {
  const n = ls.length; if (n < 2) return ls.slice();
  const o = ls.map((l, i) => ({ l, d: l, i })).sort((a, b) => a.l - b.l);
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let k = 0; k < n; k++) {
      const a = o[k], b = o[(k + 1) % n]; let gap = b.d - a.d; if (k === n - 1) gap += 360;
      if (gap < minGap) { const push = (minGap - gap) / 2; a.d -= push; b.d += push; moved = true; }
    }
    if (!moved) break;
  }
  const out = []; for (const x of o) out[x.i] = x.d; return out;
}
function wheel(rings, base, lines) {
  const C = 150, R = 142, r2 = 116, ang = (l) => (180 + (l - base)) * Math.PI / 180, X = (l, r) => (C + r * Math.cos(ang(l))).toFixed(1), Y = (l, r) => (C - r * Math.sin(ang(l))).toFixed(1);
  let h = `<circle cx="${C}" cy="${C}" r="${R}" class="wplate"/><circle cx="${C}" cy="${C}" r="${r2}" class="wline"/>`;
  for (let i = 0; i < 12; i++) { const l = i * 30; h += `<line x1="${X(l, r2)}" y1="${Y(l, r2)}" x2="${X(l, R)}" y2="${Y(l, R)}" class="wline"/><text x="${X(l + 15, 129)}" y="${Y(l + 15, 129)}" class="wsign">${SIGN_G[i] + VS}</text>`; }
  // the axes of the first ring's chart, if it has a birth time
  const ax = rings[0].pts.Ascendant != null ? rings[0] : null;
  if (ax) {
    for (const [k, lab, opp] of [['Ascendant', 'AC', 'DC'], ['Midheaven', 'MC', 'IC']]) {
      const l = ax.pts[k];
      h += `<line x1="${X(l, R + 2)}" y1="${Y(l, R + 2)}" x2="${X(l + 180, R + 2)}" y2="${Y(l + 180, R + 2)}" class="waxis"/>`;
      h += `<text x="${X(l, R + 10)}" y="${Y(l, R + 10)}" class="wax"><title>${k}</title>${lab}</text><text x="${X(l + 180, R + 10)}" y="${Y(l + 180, R + 10)}" class="wax dim">${opp}</text>`;
    }
  }
  h += `<circle cx="${C}" cy="${C}" r="52" class="wcore"/>`;
  for (const [p, q, cls] of lines || []) h += `<line x1="${X(p, 52)}" y1="${Y(p, 52)}" x2="${X(q, 52)}" y2="${Y(q, 52)}" class="wasp ${cls}"/>`;
  rings.forEach((ring, i) => {
    const rad = rings.length === 1 ? 92 : i === 0 ? 70 : 97;
    const ks = Object.keys(ring.pts).filter((k) => k !== 'Ascendant' && k !== 'Midheaven');
    const disp = spread(ks.map((k) => ring.pts[k]), rings.length === 1 ? 11 : i === 0 ? 15 : 11);
    const tr = i === 1 || rings.length === 1 ? [r2 - 6, r2] : [52, 58], lead = i === 1 || rings.length === 1 ? r2 - 6 : 58;
    ks.forEach((k, n) => {
      const l = ring.pts[k], d = disp[n];
      h += `<line x1="${X(l, tr[0])}" y1="${Y(l, tr[0])}" x2="${X(l, tr[1])}" y2="${Y(l, tr[1])}" class="wtick ${ring.cls}"/>`;
      if (Math.abs(d - l) > 0.5) h += `<line x1="${X(l, lead)}" y1="${Y(l, lead)}" x2="${X(d, i === 0 && rings.length > 1 ? rad - 8 : rad + 8)}" y2="${Y(d, i === 0 && rings.length > 1 ? rad - 8 : rad + 8)}" class="wlead ${ring.cls}"/>`;
      h += `<text x="${X(d, rad)}" y="${Y(d, rad)}" class="wpl ${ring.cls}"><title>${k}</title>${PG(k)}</text>`;
    });
  });
  return h;
}

// ---------- in-depth readings: each claim from the tradition's own texts ----------
const NOUN = { Sun: 'heart', Moon: 'feelings', Mercury: 'words', Venus: 'love', Mars: 'desire', Jupiter: 'generosity', Saturn: 'commitment', Ascendant: 'way of meeting the world' };
const THE = (k) => (k === 'Sun' || k === 'Moon' ? 'the ' + k : k), CAP = (t) => t[0].toUpperCase() + t.slice(1);
const ESS = { Sun: 'a heart', Moon: 'feeling', Mercury: 'a mind', Venus: 'love', Mars: 'desire', Jupiter: 'generosity', Saturn: 'commitment' };
const ELEM_ADJ = { fire: 'warm and quick', earth: 'grounded and practical', air: 'social and articulate', water: 'deep and tender' };
const MODE_ADJ = { cardinal: 'quick to begin', fixed: 'steady once given', mutable: 'ready to adapt' };
const HOUSE_SHORT = ['the self', 'resources', 'words and kin', 'home and roots', 'pleasure and creativity', 'daily work and care', 'partnership', 'shared depths', 'meaning and far journeys', 'one\'s calling', 'friendship and hope', 'solitude and retreat'];
// One question per planet and element: ours, not the tradition's.
const ASK = {
  Sun: { fire: 'What are you most proud of becoming lately?', earth: 'What did you do this week that felt most like you?', air: 'What have you changed your mind about this year?', water: 'When did you last feel truly seen?' },
  Moon: { fire: 'What lifts you when a day goes flat?', earth: 'What helps your body settle at the end of a day?', air: 'What would it help to say out loud tonight?', water: 'What helps you feel safe at the end of a day?' },
  Mercury: { fire: 'What are you itching to talk about?', earth: 'What practical thing would you like us to sort out together?', air: 'What have you been thinking about that you haven\'t said yet?', water: 'What is easier to write than to say?' },
  Venus: { fire: 'What would make this week more playful?', earth: 'What small comfort have you enjoyed most lately?', air: 'What did I say lately that stayed with you?', water: 'What has felt sweet to you this week?' },
  Mars: { fire: 'What do you want right now, said plainly?', earth: 'What is worth working hard for this month?', air: 'What would you like me to hear you out on?', water: 'What are you protecting at the moment?' },
  Jupiter: { fire: 'Where would you like more room to grow?', earth: 'What do we already have plenty of?', air: 'What would you love to learn next?', water: 'Where have you felt lucky lately?' },
  Saturn: { fire: 'What promise to yourself are you keeping?', earth: 'What are you building that takes patience?', air: 'Which of our habits is worth protecting?', water: 'What feels heavy that I could help carry?' }
};
// the day's question: eight for each point a transit can touch, the four above and these
const ASK_MORE = {
  Sun: ['What part of you would you like seen more?', 'What made you feel alive this week?', 'What do you want to be known for?', 'What would you do tomorrow if nobody needed anything from you?'],
  Moon: ['What has been sitting under the surface this week?', 'What did you need this week and not ask for?', 'What feels like home to you right now?', 'When you\'re low, what helps most: words, touch or quiet?'],
  Mercury: ['What conversation are you looking forward to?', 'What would you like me to ask you about more often?', 'What did you learn this week?', 'What did I misunderstand lately?'],
  Venus: ['What do I do that makes you feel loved, maybe without knowing it?', 'When did you last feel close to me?', 'What is beautiful to you right now?', 'What would a perfect slow evening together look like?'],
  Mars: ['What made you cross lately, and what was under it?', 'What are you ready to begin?', 'What deserves a firm no right now?', 'Where could we be bolder together?'],
  Jupiter: ['What are you hoping for that you haven\'t said?', 'Who has been generous to you lately?', 'What do you believe now that you didn\'t ten years ago?', 'Where should we go next, near or far?'],
  Saturn: ['What are you ready to put down?', 'What have you stuck with that you\'re glad of?', 'What boundary has been good for you?', 'What do you want us to still be doing in ten years?'],
  Ascendant: ['What did you first notice about me?', 'Where do you feel most yourself around other people?', 'When do you put on a brave face?', 'What first impression of me turned out wrong?', 'Where would you like to be braver out in the world?', 'What has someone noticed about you lately?', 'What do strangers get wrong about you?', 'How would you like to walk into this next season?']
};
const askPool = (np) => [...Object.values(ASK[np] || {}), ...ASK_MORE[np]];
const ASK_US = { fire: 'What do we start well together?', earth: 'What have we built that we are proud of?', air: 'What do we never run out of things to say about?', water: 'When do we feel closest without saying anything?' };
// plain words for today's card
const TB = { Sun: 'vitality', Moon: 'feeling', Mercury: 'words', Venus: 'love', Mars: 'desire', Jupiter: 'generosity', Saturn: 'commitment' };
const MEETS = { conjunct: 'meets', square: 'squares', trine: 'trines', opposite: 'opposes' };
// What each moving planet does to the point it touches (~), angle by angle. Our wording, after the natures of the
// planets and angles in Ptolemy and Lilly; for Uranus, Neptune and Pluto, after modern practice.
const READS = {
  Sun: { conjunct: 'puts ~ in full light', square: 'shows where ~ meets some resistance', trine: 'lets ~ be seen easily', opposite: 'shows ~ through someone else\'s eyes' },
  Moon: { conjunct: 'brings ~ close to the surface', square: 'makes ~ a little tender', trine: 'lets ~ flow easily', opposite: 'fills out the feeling around ~' },
  Mercury: { conjunct: 'puts words to ~', square: 'makes it easy to talk past each other about ~', trine: 'makes it easy to talk about ~', opposite: 'opens a two-sided conversation about ~' },
  Venus: { conjunct: 'brings warmth to ~', square: 'is kind to ~, even where your wishes don\'t quite line up', trine: 'sweetens ~', opposite: 'invites some give and take around ~' },
  Mars: { conjunct: 'puts drive and heat behind ~', square: 'puts heat under ~, so go gently with each other', trine: 'gives courage to ~', opposite: 'can set ~ against what someone else is after' },
  Jupiter: { conjunct: 'opens up ~ and gives it room', square: 'makes more of ~ than there may be room for', trine: 'gives room to grow to ~', opposite: 'asks for balance around ~, where it is easy to overdo' },
  Saturn: { conjunct: 'tests ~, and steadies it', square: 'puts a limit in the way of ~, and rewards patience', trine: 'gives steady ground to ~', opposite: 'weighs ~ against duty and other people\'s needs' },
  Uranus: { conjunct: 'shakes ~ loose', square: 'unsettles ~', trine: 'freshens ~', opposite: 'brings surprises to ~' },
  Neptune: { conjunct: 'softens the edges of ~', square: 'blurs ~, so check what is real before deciding', trine: 'lends imagination to ~', opposite: 'makes ~ harder to see clearly' },
  Pluto: { conjunct: 'goes to the root of ~', square: 'presses on ~ until something changes', trine: 'deepens ~', opposite: 'brings questions of power and depth to ~' },
  'New Moon': { conjunct: 'makes a fresh start with ~' }, 'Full Moon': { conjunct: 'marks a high point in ~', opposite: 'marks a high point in ~, with someone else in the picture' }
};
const LASTS = { Mars: 'A stretch of days that', Jupiter: 'A stretch of weeks that', Saturn: 'A stretch of weeks that', Uranus: 'A season that', Neptune: 'A season that', Pluto: 'A season that' };
const ABOUT = { Sun: ['who you are', 'who # is', 'who you two are together'], Moon: ['what you feel and need', 'what # feels and needs', 'what the two of you feel and need'], Mercury: ['how you think and speak', 'how # thinks and speaks', 'how the two of you talk'], Venus: ['how you love', 'how # loves', 'how the two of you love'], Mars: ['what you want', 'what # wants', 'what the two of you want'], Jupiter: ['what you hope for', 'what # hopes for', 'what the two of you hope for'], Saturn: ['what you have committed to', 'what # has committed to', 'what the two of you have committed to'], Ascendant: ['how you meet the world', 'how # meets the world', 'how the two of you meet the world'] };
const AN = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const ASYM = { conjunct: '☌', sextile: '⚹', square: '□', trine: '△', opposite: '☍' };
const ANG_Q = { angular: 'an angular place, where the tradition says a planet acts most visibly', succedent: 'a succedent place, where it acts with moderate strength', cadent: 'a cadent place, where it acts more quietly or behind the scenes' };
const LONG = { Sun: 'the heart, vitality and purpose', Moon: 'feeling, the body, needs and the rhythm of daily life', Mercury: 'the mind, speech and how one learns', Venus: 'love, pleasure, beauty and what feels sweet', Mars: 'desire, drive, courage and anger', Jupiter: 'generosity, faith, growth and good fortune', Saturn: 'commitment, limits, time and endurance' };
const ELEM_Q = { fire: 'fire, hot and dry: warmth, initiative, courage', earth: 'earth, cold and dry: steadiness, the senses, building', air: 'air, hot and moist: words, ideas, connection', water: 'water, cold and moist: feeling, memory, devotion' };
const MODE_Q = { cardinal: 'cardinal (Ptolemy\'s "solstitial" or "equinoctial"), a sign that begins things', fixed: 'fixed (Ptolemy\'s "solid"), a sign that holds and endures', mutable: 'mutable (Ptolemy\'s "bicorporeal"), a sign that bends and bridges' };
const DIG_Q = {
  domicile: ['at home', 'good', 'It is in its own sign. The tradition reads a planet at home as free to act in its own nature.'],
  exaltation: ['exalted', 'good', 'It is in its exaltation, the sign where the tradition says it is honoured and shows its best.'],
  detriment: ['detriment', 'hard', 'It is in its detriment, opposite its own sign. The tradition reads it as working against its grain: still able, but by effort and unusual means.'],
  fall: ['fall', 'hard', 'It is in its fall, opposite its exaltation. The tradition reads its gifts as slower to be seen or valued.']
};
const CITE = {
  planets: 'Planet natures after Lilly, Christian Astrology (1647), Book I; beneficent and maleficent after Ptolemy, Tetrabiblos I.5.',
  signs: 'Sign kinds after Ptolemy, Tetrabiblos I.11 and I.18 (the triangles); sign natures (hot, cold, dry, moist) after Lilly, Book I.',
  dignity: 'Houses of the planets and exaltations after Ptolemy, Tetrabiblos I.17 and I.19; detriment and fall from Lilly\'s table of essential dignities, Book I.',
  houses: 'Whole-sign places and their topics after Vettius Valens, Anthology (2nd century), and Lilly, Book I.',
  aspects: 'The five aspects after Ptolemy, Tetrabiblos I.13. Orbs used here: 8° with the Sun or Moon, 6° otherwise.',
  sect: 'Diurnal and nocturnal planets after Ptolemy, Tetrabiblos I.7; reading the chart by its sect follows Hellenistic practice.',
  profection: 'Annual profections after Ptolemy, Tetrabiblos IV.10 ("one year to each sign"), counted here from the rising sign, and Vettius Valens, Anthology.'
};
function deepReading(c, o) {
  // o: {pos: "Your" | "Ben's" | "The composite's", kind: 'natal'|'composite'}. A composite is midpoints, not a
  // moment, so it gets no day or night, no dignity and no strength score: those rules are for a birth.
  const comp = o.kind === 'composite', A = SKY.analyze(c), wrap = document.createElement('div'); wrap.className = 'deep';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sec = (title, sumText, paras, cite, open) => {
    const d = el('details'); if (open) d.open = true; const sm = el('summary'); sm.append(el('span', '', title)); if (sumText) sm.append(el('small', '', sumText)); d.append(sm);
    for (const t of paras) d.append(typeof t === 'string' ? el('p', '', t) : t); if (cite) d.append(el('p', 'cite', cite)); return d;
  };
  const lower = o.pos === 'Your' ? 'your' : o.pos;
  {
    const best = A.planets.slice().sort((x, y) => y.fort.score - x.fort.score), top = best[0], low = best[best.length - 1];
    const mx = Math.max(...Object.values(A.elems)), lead = Object.keys(A.elems).filter((e) => A.elems[e] === mx), modeTop = Object.keys(A.modes).sort((x, y) => A.modes[y] - A.modes[x])[0];
    const b = el('div', 'brief'); b.append(el('p', 'keye', 'In the tradition\'s terms'));
    const ul = el('ul'), li = (t) => ul.append(el('li', '', t));
    if (A.ruler) li(`Chart ruler: ${THE(A.ruler.k)} in ${A.ruler.sign}, ${SKY.ORD(A.ruler.house)} place (${HOUSE_SHORT[A.ruler.house - 1]}).`);
    if (!comp) li(`Strongest by sign: ${THE(top.k)} (${top.fort.score > 0 ? '+' : ''}${top.fort.score}${top.dignity ? ', ' + DIG_Q[top.dignity][0] : ''}).${low.fort.score < 0 ? ` Most challenged: ${THE(low.k)} (${low.fort.score}, ${DIG_Q[low.dignity] ? DIG_Q[low.dignity][0] : 'debilitated'}).` : ''}`);
    li(`Emphasis: ${lead.join(' and ')}, ${modeTop}${A.sect ? `, a ${A.sect} chart` : ''}${A.patterns.length ? `; ${A.patterns.map((x) => x.kind === 'stellium' ? `stellium in ${x.sign}` : x.kind).join(', ')}` : ''}.`);
    const tightest = A.aspects[0]; if (tightest) li(`Tightest aspect: ${THE(tightest.a)} ${tightest.aspect} ${THE(tightest.b)} (${tightest.orb.toFixed(1)}°).`);
    b.append(ul); wrap.append(b);
  }
  wrap.append(el('h2', '', 'The reading, in depth'));
  // the shape of the chart
  const shape = [];
  if (A.asc) shape.push(`Rising sign ${A.asc.sign}, ${ELEM_Q[A.asc.elem].split(':')[0]}, ${A.asc.mode}. The 1st place is ${SKY.HOUSE[0]}: how ${lower === 'your' ? 'you meet' : 'this chart meets'} the world.`);
  if (A.ruler) shape.push(`${A.asc.sign} is ruled by ${THE(A.ruler.k)}, so the tradition calls ${THE(A.ruler.k)} the ruler of the chart. It sits in ${A.ruler.sign}${A.ruler.house ? `, the ${SKY.ORD(A.ruler.house)} place (${SKY.HOUSE[A.ruler.house - 1]})` : ''}${A.ruler.dignity && !comp ? `, ${DIG_Q[A.ruler.dignity][0]}` : ''}. Wherever the chart ruler stands is read as where the life of the chart is drawn.`);
  if (A.sect) shape.push(A.sect === 'day' ? 'A day chart: the Sun was above the horizon. Ptolemy counts the Sun, Jupiter and Saturn as diurnal. In Hellenistic practice the planets of a chart\'s own sect act more at ease, and Mars, out of sect by day, is read as the harder of the two maleficent planets.' : 'A night chart: the Sun was below the horizon. Ptolemy counts the Moon, Venus and Mars as nocturnal. In Hellenistic practice the planets of a chart\'s own sect act more at ease, and Saturn, out of sect by night, is read as the harder of the two maleficent planets.');
  if (!c.timeKnown) shape.push(o.kind === 'natal' ? 'Without a birth time there is no rising sign, so no chart ruler, houses or sect, and the Moon may be a sign out.' : 'Without both birth times there is no rising sign for this chart, so no chart ruler or houses, and the Moon may be a sign out.');
  const bars = el('div', 'bars'), mx = Math.max(...Object.values(A.elems));
  for (const e of ['fire', 'earth', 'air', 'water']) { const n = A.elems[e] || 0, i = el('i'); i.style.width = (n / 7 * 100) + '%'; bars.append(el('span', '', e[0].toUpperCase() + e.slice(1)), i, el('span', '', String(n))); }
  const lead = Object.keys(A.elems).filter((e) => A.elems[e] === mx), none = ['fire', 'earth', 'air', 'water'].filter((e) => !A.elems[e]);
  shape.push(bars, `Of the seven planets, ${lead.length > 1 ? `the largest groups stand in ${lead.join(' and ')}, ${mx} each` : `${mx} stand in ${lead[0]}, ${mx > 3 ? 'more than half' : 'the largest group'}`} (${lead.map((e) => ELEM_Q[e].split(': ')[1]).join('; ')}).${none.length ? ` None in ${none.join(' or ')}: the tradition reads a missing element as a quality to reach for, often through a partner.` : ''} By mode: ${['cardinal', 'fixed', 'mutable'].map((m) => `${A.modes[m] || 0} ${m}`).join(', ')}.`);
  wrap.append(sec('The shape of the chart', A.sect ? `${A.sect} chart` : '', shape, [CITE.signs, A.sect ? CITE.sect : ''].join(' '), true));
  // patterns
  if (A.patterns.length) {
    const pp = A.patterns.map((x) => x.kind === 'stellium' ? `A stellium in ${x.sign}: ${x.planets.map(THE).join(', ')} gathered in one sign, so its matters carry extra weight.` : x.kind === 'grand trine' ? `A grand trine: ${x.planets.map(THE).join(', ')}, each trine the others, an easy circuit of gifts that can be taken for granted.` : `A T-square: ${THE(x.planets[0])} opposite ${THE(x.planets[1])}, both square ${THE(x.apex)}, where the tension gathers and asks to be worked.`);
    wrap.append(sec('Patterns', A.patterns.map((x) => x.kind).join(', '), pp, 'Pattern names (stellium, grand trine, T-square) are 20th-century; the tradition reads their parts aspect by aspect.'));
  }
  // each planet
  wrap.append(el('h2', '', 'Planet by planet'));
  const sym = (n) => (n > 0 ? '+' + n : String(n));
  for (const p of A.planets) {
    const d = el('details'), sm = el('summary'); sm.append(el('span', 'pg', PG(p.k)), el('span', '', p.k));
    if (p.dignity && !comp) sm.append(el('span', 'tag ' + DIG_Q[p.dignity][1], DIG_Q[p.dignity][0]));
    sm.append(el('small', '', `${p.sign}${p.house ? ` · ${SKY.ORD(p.house)}` : ''}`)); d.append(sm);
    // essence
    d.append(el('p', 'ess', `${CAP(THE(p.k))} in ${p.sign}${p.house ? `, ${SKY.ORD(p.house)} place` : ''}: ${ESS[p.k]} that is ${ELEM_ADJ[p.elem]} and ${MODE_ADJ[p.mode]}${p.house ? `, turned toward ${HOUSE_SHORT[p.house - 1]}` : ''}.`));
    // strength meter (Lilly's points; terms and faces not counted)
    const f = p.fort, m = el('div', 'meter'), bar = el('span', 'mbar'), fill = el('i');
    const pct = Math.max(-9, Math.min(9, f.score)) / 9 * 50; fill.style.left = (pct < 0 ? 50 + pct : 50) + '%'; fill.style.width = Math.abs(pct) + '%'; fill.className = f.score > 0 ? 'up' : f.score < 0 ? 'down' : '';
    bar.append(fill); m.append(el('span', 'mlab', 'Strength by sign'), bar, el('b', '', f.score ? sym(f.score) : '0'));
    if (!comp) d.append(m, el('p', 'mnote', f.parts.length ? f.parts.map((x) => `${x[0]} ${sym(x[1])}`).join(' · ') : 'no major dignity or debility here'));
    // derivation
    const ol = el('ol', 'derive'), li = (t) => ol.append(el('li', '', t));
    li(`Position: ${p.deg}°${String(p.min).padStart(2, '0')}′ ${p.sign}, ${comp ? 'the midpoint of your two positions, ' : ''}measured along the ecliptic from the spring equinox (the tropical zodiac).${p.k === 'Moon' && (!c.timeKnown || c.moonApprox) ? ' Approximate: the Moon moves about 13° a day.' : ''}`);
    li(`${p.sign} is ${ELEM_Q[p.elem]}; it is ${MODE_Q[p.mode]}. ${CAP(THE(p.k))} signifies ${LONG[p.k]}.`);
    if (p.house) li(`${p.house === 1 ? `${p.sign} is the rising sign itself` : `${p.sign} is the ${SKY.ORD(p.house)} sign counting from the rising sign, ${A.asc.sign}`}, so ${THE(p.k)} is in whole-sign place ${p.house}: ${SKY.HOUSE[p.house - 1]}. It is ${ANG_Q[p.angularity]}.`);
    if (!comp) li(`Dignity: ${p.sign} is ruled by ${THE(p.ruler)}${f.parts.some((x) => x[0] === 'exaltation') ? `, and it is ${THE(p.k)}'s exaltation` : ''}; its triplicity ruler ${A.sect ? `by ${A.sect}` : '(by day or by night; no sect without a birth time)'} is ${f.tripRuler.split(' or ').map(THE).join(' or ')}. ${f.parts.length ? `So ${THE(p.k)} scores ${f.parts.map((x) => `${sym(x[1])} for ${x[0]}`).join(', ')}: ${sym(f.score)}.` : `${CAP(THE(p.k))} holds none of these here, so it scores 0 before terms and faces.`}${p.dignity ? ' ' + DIG_Q[p.dignity][2] : ''}`);
    if (p.ruler !== p.k) { const rp = A.planets.find((x) => x.k === p.ruler); li(`Its ruler, ${THE(p.ruler)}, stands in ${rp.sign}${rp.house ? `, the ${SKY.ORD(rp.house)} place` : ''}${comp ? '' : ` (strength ${sym(rp.fort.score)})`}. The tradition says ${THE(p.k)} answers to ${THE(p.ruler)}, so ${LONG[p.k].split(',')[0]} is coloured by ${LONG[p.ruler].split(',')[0]}${rp.house ? `, and reaches into ${HOUSE_SHORT[rp.house - 1]}` : ''}.`); }
    else li(`${CAP(THE(p.k))} rules its own sign, so it answers to no one here.`);
    const dv = el('details', 'how'), ds = el('summary'); ds.append(el('span', '', 'How it\'s derived')); dv.append(ds, ol);
    // aspects as chips: told in full under the first of the pair, named only under the second
    const asp = A.aspects.filter((x) => x.a === p.k || x.b === p.k);
    if (asp.length) {
      d.append(el('p', 'dh', 'Aspects'));
      for (const x of asp) {
        const o = x.a === p.k ? x.b : x.a, row = el('div', 'achip ' + (x.aspect === 'square' || x.aspect === 'opposite' ? 'hard' : 'easy'));
        const tight = x.orb <= 2 ? 'tight' : x.orb <= 5 ? 'moderate' : 'wide';
        row.append(el('span', 'asym', `${PG(p.k)} ${ASYM[x.aspect]} ${PG(o)}`), el('b', '', `${x.aspect} ${THE(o)}`), el('small', '', `${x.orb.toFixed(1)}° orb · ${tight}`));
        const tx = el('p', '', `${CAP(LONG[p.k].split(',')[0])} and ${LONG[o].split(',')[0]} ${x.verb}. The two are ${x.sep.toFixed(1)}° apart; ${AN(x.aspect === 'opposite' ? 'opposition' : x.aspect === 'conjunct' ? 'conjunction' : x.aspect)} is ${x.deg}°, so the orb is ${x.orb.toFixed(1)}°: the tighter, the stronger.`);
        if (x.a === p.k) row.append(tx); d.append(row);
      }
    }
    if (o.kind === 'natal') { const q = el('div', 'ask'); q.append(el('p', 'keye', 'A question for the two of you'), el('p', '', ASK[p.k][p.elem])); d.append(q); }
    d.append(dv);
    wrap.append(d);
  }
  const cp = document.createElement('p'); cp.className = 'cite'; cp.textContent = [CITE.planets, CITE.signs, c.timeKnown ? CITE.houses : '', comp ? '' : CITE.dignity, comp ? '' : 'Strength points (domicile +5, exaltation +4, triplicity +3, detriment −5, fall −4) and triplicity rulers after Lilly\'s table of essential dignities; terms and faces are not counted here.', CITE.aspects, 'The questions are ours, not the tradition\'s.'].filter(Boolean).join(' '); wrap.append(cp);
  return wrap;
}
function sourcesBlock() {
  const d = document.createElement('details'); d.className = 'deep srcwrap';
  d.innerHTML = `<summary><span>Sources, and what research has found</span></summary>
<ul class="srcs">
<li>Ptolemy, <i>Tetrabiblos</i> (2nd century), trans. F. E. Robbins, Loeb Classical Library (1940): I.5 beneficent and maleficent planets; I.7 diurnal and nocturnal planets; I.11 kinds of signs; I.13 the aspects; I.17 the houses of the planets; I.18 the triangles; I.19 exaltations; IV.5 "Of Marriage"; IV.10 "Of the Division of Times".</li>
<li>Vettius Valens, <i>Anthology</i> (2nd century): whole-sign places, their topics, and annual profections.</li>
<li>William Lilly, <i>Christian Astrology</i> (1647), Book I: natures of the planets and signs; the table of essential dignities.</li>
<li>Robert Hand, <i>Planets in Composite</i> (1975): the midpoint composite chart.</li>
</ul>
<div class="research"><p><b>What research has found.</b> In a double-blind test published in <i>Nature</i>, astrologers did not match birth charts to personality profiles better than chance (Carlson, 1985, <i>Nature</i> 318: 419–425). A reanalysis found a marginal above-chance result, too weak to verify astrology but, its author argued, enough to question Carlson's flat negative (Ertel, 2009, <i>Journal of Scientific Exploration</i> 23(2): 125–137). A review of more than forty controlled studies found astrologers performing no better than chance (Dean and Kelly, 2003, <i>Journal of Consciousness Studies</i> 10(6–7): 175–198).</p><p>So these pages give the tradition's readings in our plain words, after the texts listed above, as prompts for talking and noticing. They do not predict, and they are not a test of whether you two fit.</p></div>`;
  return d;
}
// Today's transit for the two of you. SKY.plan lays out the whole 99 days from the shared birth details and dates, on one
// clock, so both phones show the same transit and the same question anywhere; a point's questions are asked in turn.
let planMemo = { k: '' };
function todayForUs(on = tkey) {
  const ch = charts(), n = dayNo(on), people = ['a', 'b'].filter((w) => ch[w]).map((w) => ({ who: w, chart: ch[w] })), inside = n >= 1 && n <= 99, k = `${inside ? 'all' : on}|${settings.start}|${chartKey}`;
  if (planMemo.k !== k) planMemo = { k, all: !people.length ? [] : inside ? SKY.plan(settings.start, 99, people, ch.comp) : SKY.plan(on, 14, people, ch.comp).slice(0, 1) };
  const list = inside ? planMemo.all.slice(0, n) : planMemo.all, hit = list[list.length - 1] || null, np = hit ? hit.np : 'Moon', pool = askPool(np);
  const turn = hit ? list.filter((x) => x && x.np === np).length - 1 : Math.abs(n);
  return { hit, np, moon: SKY.moonSign(parse(on)), q: pool[turn % pool.length], charts: people.length };
}
const LIST = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
// the words for one day's transit; looking at another day, they say "that day" in place of "today"
function todayWords(t, on = tkey) {
  const h = t.hit, T = nm(them());
  if (!h) return { title: `The Moon is in ${t.moon.sign}`, when: '', text: `The tradition reads this as ${t.moon.text}.`, why: t.charts ? 'No strong transit to your chart today, so this is the Moon\'s own sign.' : 'With your birth details added, this becomes a transit to your own charts.' };
  const P = (w) => (w === me() ? 'your' : `${nm(w)}'s`), N = (k) => (k === 'Ascendant' ? 'rising degree' : k);
  if (h.still) {
    const o = h.who === 'a' ? 'b' : 'a', mineA = h.who === me(), [x, y] = mineA ? [h.np, h.other] : [h.other, h.np];
    return { title: `Your ${N(x)} ${MEETS[h.aspect]} ${T}'s ${N(y)}`, when: 'A lasting link between your charts', text: `Your ${NOUN[x]} and ${T}'s ${NOUN[y]}, ${SKY.VERB[h.aspect]}.`, why: `No strong transit ${on === tkey ? 'today' : 'that day'}, so we turn to one of the closest contacts between your two birth charts.` };
  }
  const us = h.who === 'us', mineP = h.who === me(), whose = us ? 'your composite' : `${P(h.who)} natal`, chart = us ? 'your composite chart' : `${P(h.who)} chart`, rising = h.np === 'Ascendant', outer = ['Uranus', 'Neptune', 'Pluto'].includes(h.tb);
  let named = 0; const its = (a, b) => (named ? a : b), isA = h.why.map((r) => { const t = { lord: `${P(h.who)} Time Lord (the planet ruling ${mineP ? 'your' : 'their'} year)`, light: `one of the two lights of ${chart}`, ruler: its('its ruler', `the ruler of ${chart}`), strong: its('its strongest planet by sign', `the strongest planet in ${chart} by sign`), strongtie: its('one of its strongest planets by sign', `one of the strongest planets in ${chart} by sign`), love: its('its planet of love', `the planet of love in ${chart}`) }[r]; if (r !== 'lord') named = 1; return t; });
  const why = [rising ? `The rising degree is the point that was on the eastern horizon ${us ? 'in the chart you make together' : mineP ? 'when you were born' : `when ${T} was born`}. It moves about 1° every 4 minutes, so this one relies on an accurate birth time.` : `${CAP(THE(h.np))} is ${LIST(isA)}.`];
  if (h.topic) why.push(`The theme of ${mineP ? 'your' : 'that'} year is ${h.topic}.`);
  const mv = h.moved.filter((w) => !(w === h.who && h.np === h.tb)); if (mv.length) why.push(`${CAP(THE(h.tb))}, the planet doing the touching, is ${mv.length > 1 ? 'Time Lord for you both' : `${P(mv[0])} Time Lord`} this year.`);
  if (h.newLord) why.push(`With the birthday, ${mineP ? 'your' : 'their'} new year begins, and ${THE(h.newLord)} is its Time Lord.`);
  if (h.link) why.push(`It also reaches ${P(h.link.who)} ${N(h.link.k)}, which is closely linked to ${P(h.who)} ${N(h.np)} by birth.`);
  if (h.tb === 'Moon') why.push('It is a passing touch that lasts a few hours, on a day with no new slower transit.');
  if (outer) why.push(`This one is a modern reading: the older tradition did not know ${h.tb}.`);
  // when, in this phone's own time; no hour where the birth time can't support one
  const pk = new Date(h.peak), gap = dnum(parse(key(pk))) - dnum(parse(on)), now = on === tkey, today_ = now ? 'today' : 'that day', part = now ? 'this' : 'that', hr = pk.getHours(), sharp = h.timed && !rising;
  const dayIs = gap === 0 ? today_ : gap === 1 ? (now ? 'tomorrow' : 'the next day') : gap === -1 ? (now ? 'yesterday' : 'the day before') : `on ${pk.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`;
  let when = h.lunation ? `${h.orb < 0.1 ? 'Right on it' : `Within ${h.orb.toFixed(1)}°`}, ${dayIs}` : h.peakExact ? (!sharp ? `Exact around ${dayIs.replace(/^on /, '')}` : gap === 0 ? `Exact ${hr < 5 ? 'overnight' : hr < 12 ? `${part} morning` : hr < 17 ? `${part} afternoon` : `${part} evening`}` : `Exact ${dayIs}`) : h.edge || gap === 0 ? `${h.orb < 0.1 ? 'Almost exact' : `${h.orb.toFixed(1)}° from exact`}${gap === 0 && !h.edge ? ', its closest' : ''}` : `${h.orb.toFixed(1)}° from exact, closest around ${dayIs.replace(/^on /, '')}`;
  if (h.pass) when += `, pass ${h.pass[0]} of ${h.pass[1]}`; if (h.retro) when += `, while ${h.tb} is retrograde`;
  const RET = { Sun: 'solar return', Moon: 'Moon return, which comes every month' }, pw = P(h.who);
  const title = h.lunation ? `${h.eclipse ? `${h.tb === 'New Moon' ? 'A solar' : 'A lunar'} eclipse` : `The ${h.tb}`} falls ${h.aspect === 'conjunct' ? 'on' : 'opposite'} ${whose} ${N(h.np)}` : h.ret ? `${CAP(pw)} ${RET[h.tb] || `${h.tb} return`}` : `${CAP(THE(h.tb))} ${MEETS[h.aspect]} ${whose} ${N(h.np)}`;
  const about = ABOUT[h.np][us ? 2 : mineP ? 0 : 1].replace('#', T), read = READS[h.tb][h.aspect].replace('~', about);
  return { title, when, text: `${h.eclipse ? 'A turning point that' : LASTS[h.tb] || 'A day that'} ${read}.${h.ret && h.tb !== 'Moon' ? ` ${h.tb === 'Sun' ? 'The Sun' : h.tb} is back where it was at ${mineP ? 'your' : `${T}'s`} birth, so one round ends and another begins.` : ''}`, why: why.join(' ') };
}
function setChartTab(t) { chartTab = t; renderCharts(); const c = $('#chartsCard').getBoundingClientRect(); if (c.top < 0) scrollTo(0, scrollY + c.top - 8); }
function renderCharts() {
  const card = $('#chartsCard'); if (!SKY || !settings) { card.hidden = true; return; }
  card.hidden = false;
  const ch = charts(), tabs = $('#chartTabs'), T = nm(them());
  if (!['us', 'comp', 'a', 'b'].includes(chartTab) || (chartTab === 'comp' && !ch.comp)) chartTab = 'us';
  const hadFocus = tabs.contains(document.activeElement); tabs.textContent = '';
  for (const [t, name] of [['us', 'Us'], [me(), 'You'], [them(), T]]) {
    const on = t === chartTab || (t === 'us' && chartTab === 'comp'), b = document.createElement('button');
    b.className = 'tab' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on); b.textContent = name;
    b.addEventListener('click', () => setChartTab(t)); tabs.append(b); if (on && hadFocus) b.focus({ preventScroll: true });
  }
  const body = $('#chartBody'); body.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (text, fn, cls) => { const b = el('button', cls || 'btn ghost', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const toBirths = () => { const s = $('#settings'); if (s) s.open = true; turn('base'); setTimeout(() => $('#birthForm').scrollIntoView({ block: 'start' }), calm.matches ? 60 : 620); };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '-14 -14 328 328'); svg.setAttribute('class', 'wheel'); svg.setAttribute('role', 'img');
  const pos = (w) => (w === me() ? 'Your' : `${nm(w)}'s`), fmtP = (l) => { const p = SKY.place(l); return `${p.deg}° ${p.sign}`; };
  const placeOf = (c, k) => fmtP(c.pts[k]) + (c.timeKnown && c.ascSign != null && k !== 'Ascendant' && k !== 'Midheaven' ? ` · ${SKY.ORD(SKY.houseOf(c, c.pts[k]))} place` : '');
  // the wheel, with a line under it that names whichever planet was tapped. rings: [{c, cls, whose}]
  const drawWheel = (rings, lines, label) => {
    svg.innerHTML = wheel(rings.map((x) => ({ pts: x.c.pts, cls: x.cls })), rings[0].c.timeKnown ? rings[0].c.pts.Ascendant : 0, lines); svg.setAttribute('aria-label', label);
    const cap = el('p', 'wcap', 'Tap a planet to see what it is.'); cap.setAttribute('aria-live', 'polite');
    svg.addEventListener('click', (e) => {
      let best = null, bd = 30;
      for (const g of svg.querySelectorAll('.wpl')) { const r = g.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < bd) { bd = d; best = g; } }
      for (const g of svg.querySelectorAll('.lit')) g.classList.remove('lit');
      if (!best) { cap.textContent = 'Tap a planet to see what it is.'; return; }
      best.classList.add('lit'); const k = best.querySelector('title').textContent, x = rings.find((y) => best.classList.contains(y.cls));
      cap.textContent = `${x.whose} ${k}: ${placeOf(x.c, k)}. ${CAP(TB[k])}.`;
    });
    body.append(svg, cap);
  };
  const S = (t, sm, paras, cite, open) => { const d = el('details'); if (open) d.open = true; const s = el('summary'); s.append(el('span', '', t)); if (sm) s.append(el('small', '', sm)); d.append(s); for (const p of paras) d.append(typeof p === 'string' ? el('p', '', p) : p); if (cite) d.append(el('p', 'cite', cite)); return d; };
  const plist = (c, approx) => { const ul = el('ul', 'plist'); for (const k of Object.keys(c.pts)) { const li = el('li'); li.append(el('span', 'pg', PG(k)), el('b', '', k + (k === 'Moon' && approx ? ' (approx.)' : '')), el('span', 'pos', placeOf(c, k))); ul.append(li); } const d = el('div', 'deep'); d.append(S('Every position', 'sign, degree and place', [ul])); return d; };
  const rows = (cls, list) => { const w = el('div', cls); for (const [h, t] of list) { const d = el('div'); d.append(el('b', '', h), el('p', '', t)); w.append(d); } return w; };
  const inSign = (c, k) => { const si = SKY.signOf(c.pts[k]); return [SKY.SIGNS[si], `${ELEM_ADJ[SKY.ELEM[si % 4]]}, ${MODE_ADJ[['cardinal', 'fixed', 'mutable'][si % 3]]}`]; };

  if (chartTab === 'a' || chartTab === 'b') {
    const w = chartTab, c = ch[w], mineTab = w === me();
    if (!c) {
      body.append(el('p', '', mineTab ? 'Your chart needs your date and place of birth. The time is optional; it adds your rising sign and houses.' : `${T}'s chart needs a date and place of birth. Either of you can add them.`), btn('Add birth details', toBirths, 'btn'));
      body.append(sourcesBlock()); return;
    }
    const p = [];
    for (const [k, h] of [['Sun', 'At heart'], ['Moon', 'Feeling'], ['Venus', 'In love'], ['Ascendant', 'Meeting the world']]) if (c.pts[k] != null) { const [sg, adj] = inSign(c, k); p.push([h, `${CAP(adj)}. ${k === 'Ascendant' ? `${sg} rising` : `${k} in ${sg}`}${k === 'Moon' && !c.timeKnown ? ', approximate without a birth time' : ''}.`]); }
    body.append(el('p', 'keye', `${pos(w)} chart in plain words`), rows('plain', p), el('p', 'leftout', 'This is how the tradition describes these signs. Keep what rings true.'));
    const pf = SKY.profection(c, today);
    if (pf) {
      const f = (d) => d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
      const y = el('div', 'year'); y.append(el('p', 'keye', `${pos(w)} year · age ${pf.age}`), el('p', 'ytitle', `${[8, 11].includes(pf.house) ? 'An' : 'A'} ${pf.houseName.replace(' ', '-')} year in ${pf.sign}, ruled by ${THE(pf.lord)}`), el('p', '', `The tradition reads the ${pf.houseName} as ${pf.topic}. ${f(pf.from)} to ${f(pf.to)}. ${CAP(THE(pf.lord))}, lord of the year, is read as the planet whose condition in the chart and movements in the sky colour the whole year. On days it closely touches this chart, the Sky page says so; some years that is rare.`), el('p', 'cite', CITE.profection));
      const lp = SKY.analyze(c).planets.find((x) => x.k === pf.lord);
      if (lp) y.insertBefore(el('p', '', `In the birth chart ${THE(pf.lord)} stands in ${lp.sign}${lp.house ? `, the ${SKY.ORD(lp.house)} place (${SKY.HOUSE[lp.house - 1]})` : ''}${lp.dignity ? `, ${DIG_Q[lp.dignity][0]}` : ''}: so this year's matters run through there too.`), y.lastChild);
      body.append(y);
    } else body.append(el('p', 'leftout', 'Without a birth time there is no rising sign, so no houses or profection year. The Moon is approximate.'));
    drawWheel([{ c, cls: mineTab ? 'pm' : 'pt', whose: pos(w) }], [], `${pos(w)} birth chart`);
    body.append(plist(c, !c.timeKnown), deepReading(c, { pos: pos(w), kind: 'natal' }));
  } else if (chartTab === 'comp') {
    const c = ch.comp, [sg, adj] = inSign(c, 'Sun'), intro = el('div', 'year');
    body.append(btn('← Back to us', () => setChartTab('us'), 'link'));
    intro.append(el('p', 'keye', 'The chart you make together'), el('p', 'ytitle', `Composite Sun in ${sg}${c.timeKnown ? `, ${SKY.place(c.pts.Ascendant).sign} rising` : ''}`), el('p', '', `At its heart, the tradition would say, the two of you are ${adj}.`), el('p', '', 'Each point is the midpoint of your two positions, along the shorter arc. It is not a moment in the sky: Hand reads it as the chart of the relationship itself, a third thing that belongs to neither of you alone. The composite Sun is its centre, the Moon its emotional life, Venus and Mars how it loves and wants.'), el('p', 'cite', 'Robert Hand, Planets in Composite (1975). Rising sign and houses need both birth times.'));
    const q = el('div', 'ask'); q.append(el('p', 'keye', 'A question for the two of you'), el('p', '', ASK_US[SKY.ELEM[SKY.signOf(c.pts.Sun) % 4]]));
    body.append(intro, q); drawWheel([{ c, cls: 'pc', whose: 'Composite' }], [], 'Your composite chart');
    body.append(plist(c, c.moonApprox), deepReading(c, { pos: 'The composite\'s', kind: 'composite' }));
  } else {
    const t = todayForUs(), tw = todayWords(t), tc = el('div', 'todaycard');
    tc.append(el('p', 'keye', ch.a || ch.b ? 'Today, for you two' : 'Today'), el('h2', '', tw.title), ...(tw.when ? [el('p', 'cite', tw.when)] : []), el('p', '', tw.text), el('p', 'twhy', tw.why));
    const aq = el('div', 'asknow'); aq.append(el('p', 'keye', 'Ask each other'), el('p', 'qq', t.q));
    const an = askNow(tkey); if (an.q) { aq.querySelector('.qq').textContent = an.q; if (an.why && t.hit) aq.append(el('p', 'after', `It touches on ${ABOUT[t.np][t.hit.who === 'us' || t.hit.still ? 2 : t.hit.who === me() ? 0 : 1].replace('#', T)}, so that is what we ask about.`)); }
    if (inJourney(tkey)) {
      if (!couple.local) aq.append(btn(an.m ? 'See today\'s answers' : 'Answer it', goAsk, 'btn'));
      if (an.say) aq.append(el('p', 'after', an.say));
    } else aq.append(el('p', 'after', 'Ask it out loud. Answers are kept for your ninety-nine days.'));
    body.append(tc, aq);
    const A0 = ch[me()], B0 = ch[them()];
    if (!A0 || !B0) {
      body.append(el('p', 'leftout', !A0 && !B0 ? 'Add your dates, places and, if you know them, times of birth to see how your charts meet.' : `Add ${A0 ? `${T}'s` : 'your'} birth details to see how your two charts meet.`), btn('Add birth details', toBirths));
      body.append(sourcesBlock()); return;
    }
    const syn = SKY.synastry(A0, B0), tense = (a) => a === 'square' || a === 'opposite', between = (x) => `${CAP(`your ${NOUN[x.a]}`)} and ${T}'s ${NOUN[x.b]}, ${x.verb}.`;
    const ease = syn.find((x) => !tense(x.aspect)), stretch = syn.find((x) => tense(x.aspect)), es = [];
    if (ease) es.push(['One ease', between(ease)]); if (stretch) es.push(['One stretch', between(stretch)]);
    if (es.length) { const w = rows('plain', es); w.prepend(el('p', 'keye', 'Always, between your charts')); body.append(w); }
    const late = [me(), them()].filter((w) => !ch[w].timeKnown);
    if (late.length) body.append(el('p', 'leftout', `Without ${late.length > 1 ? 'your birth times' : `${late[0] === me() ? 'your' : `${T}'s`} birth time`}, ${late.length > 1 ? 'both rising signs and Moons are' : `${late[0] === me() ? 'your' : 'that'} rising sign and Moon are`} left out of the contacts below.`));
    drawWheel([{ c: A0, cls: 'pm', whose: 'Your' }, { c: B0, cls: 'pt', whose: `${T}'s` }], syn.slice(0, 6).map((x) => [A0.pts[x.a], B0.pts[x.b], tense(x.aspect) ? 'tense' : 'flow']), 'Both charts together, with the closest aspects between them drawn across the centre');
    body.append(el('p', 'key', ''));
    body.lastChild.innerHTML = '<i style="background:var(--print)"></i>you, inside <i style="background:var(--gold)"></i>them, outside · lines: the six closest; solid flows, dashed asks for effort';
    const deep = el('div', 'deep'), seen = new Set();
    const ap = syn.map((x) => { const d = el('div', 'tr'); d.append(el('b', '', `Your ${x.a} ${x.aspect} ${T}'s ${x.b} (${x.orb.toFixed(1)}°)`), el('p', '', `The tradition reads this as your ${NOUN[x.a]} and ${T}'s ${NOUN[x.b]} ${x.verb}.`)); if (!seen.has(x.aspect)) { seen.add(x.aspect); d.append(el('p', 'inv', x.always)); } return d; });
    deep.append(el('h2', '', 'Where your charts meet'));
    if (ap.length) deep.append(S('The aspects between you', `${syn.filter((x) => !tense(x.aspect)).length} flowing, ${syn.filter((x) => tense(x.aspect)).length} asking for effort`, ap, CITE.aspects.replace('8° with the Sun or Moon, 6° otherwise', '6° with the Sun or Moon, 5° with the Ascendant, 4° otherwise; contacts between the Sun, Moon, Venus, Mars and Ascendant rank first')));
    const ov = (from, into, fromName, intoName) => SKY.overlay(from, into).map((x) => `${fromName} ${x.k} falls in ${intoName} ${SKY.ORD(x.house)} place (${SKY.HOUSE[x.house - 1]}).`);
    const o1 = ov(B0, A0, `${T}'s`, 'your'), o2 = ov(A0, B0, 'Your', `${T}'s`);
    if (o1.length || o2.length) deep.append(S('Each in the other\'s houses', 'where you land in each other\'s lives', [...o1, ...o2, 'The tradition reads a partner\'s planet in your house as that partner bringing their nature into that part of your life.'], CITE.houses));
    else deep.append(S('Each in the other\'s houses', 'needs a birth time', ['Houses need a birth time for the person whose houses they are.'], ''));
    const eA = SKY.analyze(A0).elems, eB = SKY.analyze(B0).elems, top = (e) => Object.keys(e).sort((x, y) => e[y] - e[x])[0];
    deep.append(S('Your elements side by side', `${top(eA)} and ${top(eB)}`, [`The largest group of your planets is in ${top(eA)}; of ${T}'s, in ${top(eB)}. ${top(eA) === top(eB) ? 'The same element: the tradition reads this as an easy, shared temperament.' : ['fire', 'air'].includes(top(eA)) === ['fire', 'air'].includes(top(eB)) ? 'Fire and air feed each other in the tradition (both hot); so do earth and water (both cold).' : 'One hot, one cold, in the tradition\'s terms: complementary, each holding what the other has less of.'}`], CITE.signs));
    // Ptolemy IV.5: kept as history, last and closed, with no tally
    const ul = el('ul', 'srcs'); for (const x of SKY.luminaries(A0, B0)) { const li = el('li'); li.append(el('b', '', `Your ${x.a} and ${T}'s ${x.b}: `), `${x.kind}${x.approx ? ' (approximate)' : ''}${x.kind === 'trine' || x.kind === 'sextile' ? ', harmonious in Ptolemy\'s sense' : ''}`); ul.append(li); }
    deep.append(S('An old test of marriages', 'Ptolemy, 2nd century', ['Ptolemy\'s chapter on marriage gives one test between two charts: "Marriages for the most part are lasting when in both the genitures the luminaries happen to be in harmonious aspect", that is, trine or sextile by sign, "even more when the husband\'s moon is in such aspect with the wife\'s sun." Here both directions are shown. It is here as history, not as a measure of the two of you.', ul], 'Ptolemy, Tetrabiblos IV.5, "Of Marriage", trans. Robbins (1940).'));
    const [csg, cadj] = inSign(ch.comp, 'Sun'), cw = el('div', 'year'); cw.append(el('p', 'keye', 'The chart you make together'), el('p', 'ytitle', `Composite Sun in ${csg}`), el('p', '', `Halfway between your two charts: ${cadj}.`), btn('See your composite chart', () => setChartTab('comp')));
    body.append(deep, cw);
  }
  body.append(sourcesBlock());
}

// ---------- birth details form ----------
let cities = null, citiesP = null;
const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function loadCities() { if (!citiesP) citiesP = fetch('/vendor/cities.json').then((r) => r.json()).then((d) => { cities = d; cities.k = d.c.map((x) => fold(x[0])); return d; }); return citiesP; }
function renderBirthForm() {
  const box = $('#birthPeople'); if (birthDirty || box.contains(document.activeElement)) return;
  box.textContent = '';
  for (const w of [me(), them()]) {
    const b = (settings.births || {})[w] || {}, f = document.createElement('div'); f.className = 'bperson'; f.dataset.w = w;
    // the month and day come from the birthday already on the calendar; only the year is new
    const bd = (settings.dates || []).find((d) => d.kind === 'birthday' && d.who === w), md = bd ? bd.md : '';
    const dateField = md ? `<div><label>Year of birth <small>born ${new Date(2000, +md.slice(0, 2) - 1, +md.slice(3)).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</small></label><input type="number" class="byear" inputmode="numeric" min="1900" max="${today.getFullYear()}" placeholder="e.g. 1990"></div>` : '<div><label>Date of birth</label><input type="date" class="bdate"></div>';
    f.innerHTML = `<p class="lhead"></p>${dateField}<div><label>Time of birth <small>if known</small></label><input type="time" class="btime"></div><label>Place of birth</label><input class="bplace" autocomplete="off" placeholder="Start typing a city"><div class="bres" role="listbox"></div><p class="beatnote bchosen"></p>`;
    f.dataset.md = md;
    f.querySelector('.lhead').textContent = w === me() ? `${nm(w)} (you)` : nm(w);
    if (md) f.querySelector('.byear').value = b.date ? b.date.slice(0, 4) : ''; else f.querySelector('.bdate').value = b.date || '';
    f.querySelector('.btime').value = b.time || '';
    f.querySelector('.bplace').value = (b.place && b.place.name) || '';
    if (b.place) { f.dataset.place = JSON.stringify(b.place); f.querySelector('.bchosen').textContent = `${b.place.lat}°, ${b.place.lon}° · ${b.place.tz}`; }
    const inp = f.querySelector('.bplace'), res = f.querySelector('.bres');
    inp.addEventListener('focus', loadCities, { once: true });
    inp.addEventListener('input', async () => {
      const q = fold(inp.value.trim()); res.textContent = ''; delete f.dataset.place; f.querySelector('.bchosen').textContent = '';
      if (q.length < 2) return; await loadCities();
      const hits = []; for (let i = 0; i < cities.c.length && hits.length < 8; i++) if (cities.k[i].startsWith(q)) hits.push(cities.c[i]);
      for (const x of hits) {
        const o = document.createElement('button'); o.type = 'button'; o.className = 'bopt'; o.setAttribute('role', 'option'); o.textContent = `${x[0]} · ${x[1]}`;
        o.addEventListener('click', () => { const pl = { name: `${x[0]}, ${x[1]}`, lat: x[2], lon: x[3], tz: cities.tz[x[4]] }; f.dataset.place = JSON.stringify(pl); inp.value = pl.name; res.textContent = ''; f.querySelector('.bchosen').textContent = `${pl.lat}°, ${pl.lon}° · ${pl.tz}`; });
        res.append(o);
      }
      if (!hits.length) res.append(Object.assign(document.createElement('p'), { className: 'beatnote', textContent: 'Not listed. Try the nearest larger city: within about 50 km makes less than a degree of difference.' }));
    });
    box.append(f);
  }
}
$('#birthPeople').addEventListener('input', () => { birthDirty = true; });
$('#birthPeople').addEventListener('click', (e) => { if (e.target.closest('.bopt')) birthDirty = true; });
$('#birthForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const births = Object.assign({}, settings.births || {}); let bad = '';
  for (const f of document.querySelectorAll('#birthPeople .bperson')) {
    const w = f.dataset.w, time = f.querySelector('.btime').value, pl = f.dataset.place ? JSON.parse(f.dataset.place) : null;
    const yr = f.dataset.md ? f.querySelector('.byear').value.trim() : '';
    if (f.dataset.md && yr && !(/^\d{4}$/.test(yr) && +yr >= 1900 && +yr <= today.getFullYear())) { bad = `Enter ${nm(w)}'s year of birth as four digits.`; continue; }
    const date = f.dataset.md ? (yr ? `${yr}-${f.dataset.md}` : '') : f.querySelector('.bdate').value;
    if (!date && !pl) { delete births[w]; continue; }
    if (!date || !pl) { bad = `Add both ${f.dataset.md ? 'a year' : 'a date'} and a listed place for ${nm(w)}, or leave both empty.`; continue; }
    births[w] = { date, time, place: pl };
    // a full birth date also fills in the birthday on the calendar if it was missing
    if (!f.dataset.md) { settings.dates = (settings.dates || []).filter((d) => !(d.kind === 'birthday' && d.who === w)).concat({ md: date.slice(5), kind: 'birthday', who: w }); }
  }
  if (bad) { toast(bad); return; }
  const next = Object.assign({}, settings, { births }), btn = $('#birthForm button[type=submit]');
  document.activeElement.blur();
  if (!couple.local) {
    btn.disabled = true; settingsPending++;
    try { await api('POST', { action: 'settings', settings: next }); }
    catch (err) { settingsPending--; btn.disabled = false; toast(err.status === 400 ? 'Those birth details weren\'t accepted. Check the year and pick the place from the list.' : 'That didn\'t save. Check your connection and try again; what you typed is still here.'); return; }
    settingsPending--; btn.disabled = false;
  }
  settings = next; birthDirty = false; chartKey = ''; if (couple.local) saveLocal(); render();
  const n = Object.keys(births).length;
  toast(n === 2 ? 'Saved. Both charts are drawn, on the Charts face.' : n === 1 ? 'Saved. One chart is drawn; add the other to see them together.' : 'Saved.');
});

// ---------- the print: one leaflet develops for each day you both crossed off ----------
const NS = 'http://www.w3.org/2000/svg';
let printBuilt = false;
function buildPrint() {
  const svg = $('#print'); svg.textContent = '';
  const mk = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  svg.append(mk('rect', { width: 200, height: 260, fill: '#14386b' }), mk('rect', { id: 'wash', width: 200, height: 260, fill: '#9dbbdd' }));
  // rachis: a gentle curve from the base (day 1) to the tip (day 99)
  const P = (t) => { const x = 100 + 14 * Math.sin(t * 2.2) - 6 * t, y = 250 - 232 * t; return [x, y]; };
  let d = ''; for (let i = 0; i <= 40; i++) { const [x, y] = P(i / 40); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
  svg.append(mk('path', { d, fill: 'none', stroke: '#faf9f0', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.9 }));
  const g = mk('g', { id: 'pinnae' }); svg.append(g);
  // 49 opposite pairs (days 1-98, base to tip) and one terminal leaflet at the tip (day 99)
  const leafPath = (x, y, a, len) => {
    const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len, w = len * 0.075;
    const nx = Math.cos(a + Math.PI / 2) * w, ny = Math.sin(a + Math.PI / 2) * w, mx = x + Math.cos(a) * len * 0.45, my = y + Math.sin(a) * len * 0.45;
    const f = (v) => v.toFixed(1);
    return `M${f(x)} ${f(y)}Q${f(mx + nx)} ${f(my + ny)} ${f(tx)} ${f(ty)}Q${f(mx - nx)} ${f(my - ny)} ${f(x)} ${f(y)}Z`;
  };
  for (let i = 0; i < 99; i++) {
    let d;
    if (i === 98) { const [x, y] = P(0.965), [x2, y2] = P(1); d = leafPath(x, y, Math.atan2(y2 - y, x2 - x), 9); }
    else {
      const j = Math.floor(i / 2), t = 0.02 + 0.93 * j / 48, [x, y] = P(t), [x2, y2] = P(Math.min(1, t + 0.01));
      const up = Math.atan2(y2 - y, x2 - x), side = i % 2 ? 1 : -1;
      const len = 6 + 52 * Math.pow(1 - t, 0.85) * Math.min(1, (t + 0.1) / 0.28);
      d = leafPath(x, y, up + side * (1.25 - 0.45 * t), len);
    }
    const leaf = mk('path', { d, class: 'pin' });
    const ti = mk('title', {}); ti.textContent = `Day ${i + 1}`; leaf.append(ti); g.append(leaf);
  }
  printBuilt = true;
}
function renderPrint() {
  if (!printBuilt) buildPrint();
  const s = parse(settings.start); let tog = 0;
  const pins = $('#pinnae').children;
  // a leaflet that develops while the calendar face is out of view waits, so you see it develop when you turn to it
  const seen = !$('#face-calendar').hidden && !$('#app').hidden, live = $('#print').classList.contains('live');
  for (let i = 0; i < 99; i++) { const d = new Date(s); d.setDate(d.getDate() + i); const k = key(d), on = mine(k) && theirs(k); if (on) tog++; if (on && !seen && live && !pins[i].classList.contains('on')) continue; pins[i].classList.toggle('on', on); }
  $('#wash').setAttribute('opacity', (0.3 * (1 - tog / 99)).toFixed(3));
  $('#print').setAttribute('aria-label', `A fern print: ${tog} of 99 leaflets developed, one for each day you both crossed off.`);
  $('#printt').textContent = `${tog} / 99 days crossed off together`;
  // transitions only after the first paint, so nothing animates on load
  if (!$('#print').classList.contains('live')) requestAnimationFrame(() => requestAnimationFrame(() => $('#print').classList.add('live')));
}

// ---------- heartbeat ----------
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 120 ? 'an hour ago' : m < 1440 ? `${Math.round(m / 60)} hours ago` : 'yesterday'; };
function renderBeat() {
  $('#beatCard').hidden = !!couple.local;
  $('#beatName').textContent = nm(them());
  const t = Number(touches[them()]) || 0, seen = Number(store.get(LS_BEAT)) || 0;
  if (t > seen) {
    store.set(LS_BEAT, t);
    if (Date.now() - t < 36 * 3600e3) arrive(t, touchKinds[them()]);
  }
}
function arrive(t, kind) {
  if (kind === 'paw') {
    const g = $('#glow'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); setTimeout(() => g.classList.remove('on'), 3200);
    buzz([20, 80, 20]); toast(petOf(tkey, me()) ? `${nm(them())} sent you a paw.` : `${nm(them())} sent you a paw. Today's pet page is waiting for yours.`); renderDots(); return;
  }
  if (kind === 'breathe' && Date.now() - t < 90000) {
    const g = $('#glow'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); setTimeout(() => g.classList.remove('on'), 3200);
    buzz([30, 120, 40]); $('#breath').classList.add('invite'); setTimeout(() => $('#breath').classList.remove('invite'), 60000);
    toast(`${nm(them())} is holding the breath circle. Turn to Together to hold it with them.`); renderDots(); return;
  }
  const g = $('#glow'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on');
  setTimeout(() => g.classList.remove('on'), 3200);
  buzz([30, 120, 40]);
  const when = Date.now() - t > 5 * 60000 ? ` (${ago(t)})` : '';
  toast(`${nm(them())} is thinking of you${when}.`);
}
$('#beat').addEventListener('click', async () => {
  if (couple.local) return;
  if (Date.now() - lastBeat < 15000) { toast('Sent. Let that one land first.'); return; }
  lastBeat = Date.now(); buzz(24);
  const b = $('#beat'); b.classList.remove('sent'); void b.offsetWidth; b.classList.add('sent');
  try { await api('POST', { action: 'touch', who: me() }); toast(`A heartbeat is on its way to ${nm(them())}.`); }
  catch (e) { lastBeat = 0; toast('That didn\'t send. Check your connection.'); }
});

// ---------- breathe together ----------
// Both hold the circle; it swells and settles on a shared 10-second cycle (4 s in, 6 s out,
// six breaths a minute), timed from the server's clock so both phones move as one.
let holding = false, together = false, clockOff = 0, holdLoop = null, breathRaf = 0, breaths = 0, lastPhase = 0, lastInvite = 0;
const CYCLE = 10000, IN = 4000;
async function holdPing(on) {
  const t0 = Date.now();
  try {
    const r = await api('POST', { action: 'hold', who: me(), on });
    clockOff = r.now - (t0 + Date.now()) / 2;
    if (!on) return;
    if (r.together && !together) { buzz([20, 80, 20]); breaths = 0; }
    together = !!r.together; breathText();
  } catch (e) { if (on) { $('#breathStatus').textContent = 'Can\'t reach the calendar right now.'; } }
}
function breathText() {
  if (!holding) { $('#breathStatus').textContent = ''; return; }
  $('#breathStatus').textContent = together ? (breaths >= 3 ? `${breaths} breaths together.` : 'Together. Breathe in as it grows, out as it settles.') : `Waiting for ${nm(them())} to hold too. You can breathe in the meantime.`;
}
function breathFrame() {
  const ph = ((Date.now() + clockOff) % CYCLE + CYCLE) % CYCLE;
  const k = ph < IN ? (1 - Math.cos(Math.PI * ph / IN)) / 2 : (1 + Math.cos(Math.PI * (ph - IN) / (CYCLE - IN))) / 2;
  const ring = $('#breathRing'); ring.style.transform = `scale(${(0.62 + 0.38 * k).toFixed(3)})`;
  $('#breathText').textContent = ph < IN ? 'Breathe in' : 'Breathe out';
  if (ph < lastPhase && together) { breaths++; if (breaths === 3) buzz([14, 60, 14]); breathText(); }
  lastPhase = ph;
  breathRaf = requestAnimationFrame(breathFrame);
}
function startHold(e) {
  if (holding || couple.local) return; if (e) { e.preventDefault(); try { $('#breath').setPointerCapture(e.pointerId); } catch (x) {} }
  holding = true; together = false; breaths = 0; lastPhase = 0;
  const b = $('#breath'); b.classList.add('held'); b.classList.remove('invite');
  breathText(); holdPing(true); holdLoop = setInterval(() => holdPing(true), 1500);
  if (!calm.matches) breathRaf = requestAnimationFrame(breathFrame); else $('#breathText').textContent = 'Holding';
  if (Date.now() - lastInvite > 60000) { lastInvite = Date.now(); api('POST', { action: 'touch', who: me(), kind: 'breathe' }).catch(() => {}); }
}
function stopHold() {
  if (!holding) return; holding = false; together = false;
  clearInterval(holdLoop); cancelAnimationFrame(breathRaf); holdPing(false);
  const b = $('#breath'); b.classList.remove('held'); $('#breathRing').style.transform = ''; $('#breathText').textContent = 'Hold to breathe together';
  breathText();
}
{
  const b = $('#breath');
  b.addEventListener('pointerdown', startHold);
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, stopHold);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); startHold(); } });
  b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stopHold(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopHold(); });
}

// ---------- appreciation ----------
let thxT = null;
function renderThanks() {
  const card = $('#thanksCard'), fut = parse(sel) > today;
  card.hidden = !!couple.local || !inJourney(sel) || fut;
  if (card.hidden) return;
  $('#thanksLabel').textContent = `One thing I appreciated about ${nm(them())} ${sel === tkey ? 'today' : 'that day'}`;
  const inp = $('#thanksIn'); if (document.activeElement !== inp) inp.value = (thanks[sel] && thanks[sel][me()] && thanks[sel][me()].text) || '';
  const th = thanks[sel] && thanks[sel][them()], box = $('#thanksTheirs'); box.textContent = '';
  if (th && th.text) { const p = document.createElement('p'); p.className = 'theirnote thx'; const sm = document.createElement('small'); sm.textContent = `${nm(them())} appreciated about you`; p.append(sm, th.text); box.append(p); }
  // a new appreciation from them, on any day, gets a gentle note once
  const seen = store.get(LS_THX) || 0; let newest = 0;
  for (const d in thanks) { const x = thanks[d][them()]; if (x && x.text && x.at > newest) newest = x.at; }
  if (newest > seen) { store.set(LS_THX, newest); if (seen) toast(`${nm(them())} appreciated something about you.`); }
}
function saveThanks() {
  const k = sel, v = $('#thanksIn').value.trim().slice(0, 280), cur = (thanks[k] && thanks[k][me()] && thanks[k][me()].text) || '';
  if (v === cur || couple.local) return;
  (thanks[k] ??= {})[me()] = { text: v, at: Date.now() };
  api('POST', { action: 'thanks', day: k, who: me(), text: v }).then(() => { if (v) $('#thanksSaved').textContent = `Saved. ${nm(them())} will see it.`; setTimeout(() => { $('#thanksSaved').textContent = ''; }, 2500); })
    .catch(() => { $('#thanksSaved').textContent = 'That didn\'t save. Check your connection.'; });
}
$('#thanksIn').addEventListener('input', () => { clearTimeout(thxT); thxT = setTimeout(saveThanks, 900); });
$('#thanksIn').addEventListener('blur', () => { clearTimeout(thxT); saveThanks(); });

// ---------- the keepsake ----------
function xSvg(k, size) {
  let l = '';
  if (theirs(k)) l += `<polyline class="t" points="${lineOf(marks[k][them()], 'b')}"/>`;
  if (mine(k)) l += `<polyline class="m" points="${lineOf(marks[k][me()], 'a')}"/>`;
  return `<svg class="kx" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${l}</svg>`;
}
function openKeepsake() {
  const K = $('#keepBody'); K.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const s = parse(settings.start), e = new Date(s); e.setDate(e.getDate() + 98);
  let tog = 0; for (let i = 0; i < 99; i++) { const d = new Date(s); d.setDate(d.getDate() + i); if (mine(key(d)) && theirs(key(d))) tog++; }
  const cover = el('section', 'kcover');
  const fern = $('#print').cloneNode(true); fern.removeAttribute('id'); fern.classList.remove('live'); fern.classList.add('kfern'); fern.querySelector('#wash') && fern.querySelector('#wash').removeAttribute('id'); fern.querySelector('#pinnae') && fern.querySelector('#pinnae').removeAttribute('id');
  cover.append(el('p', 'keye', 'Our days'), fern, el('h2', 'ktitle', `${settings.names.a || ''} & ${settings.names.b || ''}`), el('p', 'kdates', `${fmt(settings.start)} – ${fmt(key(e))}`), el('p', 'kcount', `${tog} of 99 days crossed off together`));
  K.append(cover);
  const sheet = el('section', 'ksheet'); sheet.append(el('h3', 'kh', 'Ninety-nine days'));
  const grid = el('div', 'kgrid');
  for (let i = 0; i < 99; i++) { const d = new Date(s); d.setDate(d.getDate() + i); const k = key(d); const c = el('div', 'kcell' + (mine(k) && theirs(k) ? ' both' : '')); c.innerHTML = xSvg(k, 40); c.append(el('span', '', String(i + 1))); grid.append(c); }
  sheet.append(grid); K.append(sheet);
  for (let i = 0; i < 99; i++) {
    const d = new Date(s); d.setDate(d.getDate() + i); const k = key(d);
    if (d > today) break;
    const a = mine(k), b = theirs(k), ta = thanks[k] || {}, c = contentOf(k);
    const pets = petList.some((p) => p.day === k);
    if (!a && !b && !ta.a && !ta.b && !answers[k] && !pets) continue;
    const day = el('section', 'kday');
    const head = el('div', 'khead'); head.innerHTML = xSvg(k, 56);
    const ht = el('div'); ht.append(el('p', 'keye', `Day ${i + 1}`), el('p', 'kdate', long(d))); head.append(ht); day.append(head);
    if (c && c.q) { const q = el('blockquote', 'kq', c.q.t); day.append(q, el('p', 'kcite', `— ${c.q.a}${c.q.s ? ', ' + c.q.s : ''}`)); }
    const addNote = (label, text) => { if (!text) return; const p = el('p', 'knote'); p.append(el('small', '', label), text); day.append(p); };
    if (a) addNote('Your reflection', marks[k][me()].note);
    if (a && b) addNote(`${nm(them())}'s reflection`, marks[k][them()].note);
    const aw = answers[k] || {}, aq = (aw[me()] || aw[them()] || {}).q; if (aq) { day.append(el('p', 'keye', 'You asked each other'), el('p', 'knote', aq)); for (const w of [me(), them()]) if (aw[w] && (w === me() || aw[me()] || k !== tkey)) addNote(w === me() ? 'Your answer' : `${nm(w)}'s answer`, aw[w].text); }
    if (ta[me()] && ta[me()].text) addNote(`You appreciated about ${nm(them())}`, ta[me()].text);
    if (ta[them()] && ta[them()].text) addNote(`${nm(them())} appreciated about you`, ta[them()].text);
    if (pets) { const pb = el('div', 'kpets'); pb.dataset.day = k; day.append(el('p', 'keye', 'In the pet love book'), pb); }
    K.append(day);
  }
  const foot = el('p', 'kfoot', 'Made with Our days, by Ousios with Claude. Your words, drawings and photos are yours; the quotes belong to their authors.'); K.append(foot);
  const kp = $('#keepPrint'); kp.disabled = true; kp.textContent = 'Gathering your pages…';
  keepSketch(K, foot).catch(() => {}).finally(() => { kp.disabled = false; kp.textContent = 'Print or save as PDF'; });
  $('#app').hidden = true; $('#facebar').hidden = true; $('#keepsake').hidden = false; scrollTo(0, 0);
}
$('#keepOpen').addEventListener('click', openKeepsake);
$('#keepPrint').addEventListener('click', () => window.print());
$('#keepBack').addEventListener('click', () => { $('#keepsake').hidden = true; $('#app').hidden = false; $('#facebar').hidden = false; $('#keepOpen').scrollIntoView({ block: 'center' }); });

// ---------- sealed letters ----------
const fmt = (k) => parse(k).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
function occasions() {
  const out = [], seen = new Set(), add = (k, label) => { if (k > tkey && !seen.has(k)) { seen.add(k); out.push({ k, label }); } };
  const nextOf = (md) => { let k = `${today.getFullYear()}-${md}`; if (k <= tkey) k = `${today.getFullYear() + 1}-${md}`; return k; };
  for (const d of settings.dates || []) {
    if (d.kind === 'birthday' && d.who === them()) add(nextOf(d.md), `${nm(them())}'s birthday`);
    if (d.kind === 'anniversary') add(nextOf(d.md), 'Your anniversary');
  }
  const e = parse(settings.start); e.setDate(e.getDate() + 98); add(key(e), 'Day 99');
  return out.sort((x, y) => (x.k < y.k ? -1 : 1));
}
function renderLetters() {
  const box = $('#letters'); $('#lettersCard').hidden = !!couple.local; if (couple.local) return;
  if (writing) return;
  box.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const seen = store.get(LS_LET) || [];
  // opened letters first: theirs to you, then yours to them
  const opened = letters.filter((l) => l.open).sort((x, y) => (x.opens < y.opens ? 1 : -1));
  for (const l of opened) {
    const id = l.who + '|' + l.opens, isNew = l.who === them() && !seen.includes(id);
    const row = el('div', 'lrow');
    const btn = el('button', 'btn' + (isNew ? '' : ' ghost'), l.who === them() ? `Read ${nm(them())}'s letter · ${fmt(l.opens)}` : `Your letter to ${nm(them())} · ${fmt(l.opens)}`);
    btn.addEventListener('click', () => { reading = reading === id ? null : id; if (!seen.includes(id)) { seen.push(id); store.set(LS_LET, seen); } renderLetters(); });
    row.append(btn);
    if (reading === id) { const lt = el('div', 'letter'); lt.append(el('p', 'lfrom', l.who === them() ? `From ${nm(them())}` : `From you`), el('p', 'lbody', l.body)); row.append(lt); }
    box.append(row);
  }
  for (const o of occasions()) {
    const mineL = letters.find((l) => l.who === me() && l.opens === o.k), theirL = letters.find((l) => l.who === them() && l.opens === o.k);
    const row = el('div', 'lrow');
    row.append(el('p', 'lhead', `${o.label} · ${fmt(o.k)}`));
    if (theirL) row.append(el('p', 'lsealed', `${nm(them())} sealed a letter for you. It opens that morning.`));
    if (mineL) {
      row.append(el('p', 'lsealed', 'Your letter is sealed. Not even you can reread it until then.'));
      const again = el('button', 'link', 'Write it again'); again.addEventListener('click', () => openWriter(o, true)); row.append(again);
    } else { const w = el('button', 'btn ghost', `Write to ${nm(them())}`); w.addEventListener('click', () => openWriter(o, false)); row.append(w); }
    box.append(row);
  }
  const keys = new Set(occasions().map((o) => o.k));
  for (const l of letters.filter((x) => x.who === them() && !x.open && !keys.has(x.opens)).sort((x, y) => (x.opens < y.opens ? -1 : 1))) {
    const row = el('div', 'lrow'); row.append(el('p', 'lhead', fmt(l.opens)), el('p', 'lsealed', `${nm(them())} sealed a letter for you. It opens that morning.`)); box.append(row);
  }
}
function openWriter(o, again) {
  writing = o; const box = $('#letters'); box.textContent = '';
  const wrap = document.createElement('div'); wrap.className = 'lrow';
  wrap.innerHTML = '<p class="lhead"></p><p class="lsealed"></p><label for="lbody">Your letter</label><textarea id="lbody" maxlength="6000"></textarea><button class="btn" id="lseal">Seal it</button><button class="link" id="lcancel">Not now</button>';
  wrap.querySelector('.lhead').textContent = `For ${o.label.toLowerCase().startsWith('your') ? 'your anniversary' : o.label} · ${fmt(o.k)}`;
  wrap.querySelector('.lsealed').textContent = again ? 'This replaces the letter you sealed before. Once sealed, it stays closed to you both until that morning.' : `Once sealed, it stays closed to you both until that morning. Then ${nm(them())} can open it.`;
  box.append(wrap); const ta = $('#lbody'); ta.focus();
  $('#lcancel').addEventListener('click', () => { writing = null; renderLetters(); });
  $('#lseal').addEventListener('click', async () => {
    const body = ta.value.trim(); if (!body) { ta.focus(); return; }
    const [y, m, d] = o.k.split('-').map(Number), tz = new Date(y, m - 1, d).getTimezoneOffset();
    $('#lseal').disabled = true;
    try {
      await api('POST', { action: 'letter', who: me(), opens: o.k, tz, body });
      letters = letters.filter((l) => !(l.who === me() && l.opens === o.k)).concat({ who: me(), opens: o.k, open: false, body: '', at: Date.now() });
      writing = null; renderLetters(); buzz([14, 50, 20]); toast(`Sealed. It opens on ${fmt(o.k)}.`);
    } catch (e) { $('#lseal').disabled = false; toast('That didn\'t seal. Check your connection and try again.'); }
  });
}

// ---------- setup, join, settings ----------
const mdOf = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v.slice(5) : '');
function buildSettings(o) {
  const dates = [];
  if (mdOf(o.bdThem)) dates.push({ md: mdOf(o.bdThem), kind: 'birthday', who: o.themW });
  if (mdOf(o.bdMe)) dates.push({ md: mdOf(o.bdMe), kind: 'birthday', who: o.meW });
  if (mdOf(o.anni)) dates.push({ md: mdOf(o.anni), kind: 'anniversary', who: '' });
  const births = JSON.parse(JSON.stringify((settings && settings.births) || {}));
  for (const d of dates) if (d.kind === 'birthday' && births[d.who]) births[d.who].date = births[d.who].date.slice(0, 5) + d.md;
  return { start: o.start, names: { [o.meW]: o.nMe.trim().slice(0, 40), [o.themW]: o.nThem.trim().slice(0, 40) }, dates, births };
}
// ---------- cribbage: the Play face ----------
// The server deals and decides every move; this phone shows the table, sends your move, and
// polls every few seconds while the face is open so the two of you can play live. Away from
// the face, the main refresh carries a one-line summary (whose move it is) for the dot and toast.
const LS_CRIB = 'ourdays.crib';
const escH = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let gameBrief = null, gameBriefV = -1;
const PLAY = { base: null, C: null, A: null, geo: null, g: null, v: -1, seen: { a: 0, b: 0 }, skew: 0, sel: [], busy: false, pollT: null, pegsShown: null, boardFor: '', anim: {}, showSeen: 0, loaded: false };
async function playLibs() {
  if (PLAY.C) return;
  const [C, A] = await Promise.all([import('./crib.js'), import('./crib-art.js')]);
  PLAY.C = C; PLAY.A = A; PLAY.geo = A.boardGeometry();
}
const cribStore = () => { const all = store.get(LS_CRIB) || {}; return (couple && all[couple.code]) || {}; };
const cribSave = (o) => { if (!couple) return; const all = store.get(LS_CRIB) || {}; all[couple.code] = Object.assign({}, all[couple.code] || {}, o); store.set(LS_CRIB, all); };
// a finished game needs nobody once this phone has seen how it ended
function cribNeedsMe() {
  const gb = gameBrief; if (!gb || !gb.needs || !gb.needs[me()]) return false;
  return !(gb.phase === 'done' && cribStore().ended === gb.n);
}
const who2 = (w) => (w === me() ? 'You' : escH(nm(w)));
const whose = (w) => (w === me() ? 'your' : escH(nm(w)) + '\'s');

async function gameGet() {
  const r = await fetch('/api/couple', { cache: 'no-store', headers: { 'x-couple': couple.code, 'x-part': 'game', 'x-who': me() } });
  if (!r.ok) { const e = new Error('game ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
async function gamePost(move) {
  const r = await fetch('/api/couple', { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': couple.code }, body: JSON.stringify({ action: 'game', who: me(), move, v: PLAY.v }) });
  let j = null; try { j = await r.json(); } catch (e) {}
  return { status: r.status, j };
}

// take a game state from the server; redraw only when it moved on
function takeGame(j, force) {
  if (!j || !('game' in j)) return;
  PLAY.seen = j.seen || PLAY.seen; PLAY.skew = Date.now() - (j.now || Date.now());
  // only a newer version moves the table: a poll sent before your tap can arrive after it.
  // A different game (or none) is taken whatever its number, so a reset calendar still loads.
  const other = !j.game !== !PLAY.g || (j.game && PLAY.g && j.game.n !== PLAY.g.n);
  const moved = j.v > PLAY.v || (j.v !== PLAY.v && other); PLAY.loaded = true;
  if (moved || force) {
    const before = PLAY.g;
    PLAY.g = j.game; PLAY.v = j.v;
    PLAY.sel = PLAY.sel.filter((c) => PLAY.g && Array.isArray(PLAY.g.hands[me()]) && PLAY.g.hands[me()].includes(c));
    gameBrief = PLAY.g ? { v: j.v, phase: PLAY.g.phase, needs: PLAY.C.needs(PLAY.g), pegs: { a: PLAY.g.pegs.a[0], b: PLAY.g.pegs.b[0] }, winner: PLAY.g.winner, n: PLAY.g.n, dealer: PLAY.g.dealer } : null; gameBriefV = j.v;
    renderPlay();
    if (before && PLAY.g && before.n === PLAY.g.n && before.hand === PLAY.g.hand) moments((PLAY.g.events || []).slice((before.events || []).length));
    if (typeof renderDots === 'function') renderDots();
  }
  renderPresence();
}

async function openPlay() {
  if (!couple || couple.local) { renderPlayOffline(); return; }
  try { await playLibs(); } catch (e) { $('#cbMain').innerHTML = '<p class="cbstatus">The game couldn\'t load. Check your connection and turn back to this face.</p>'; return; }
  buildBoard(); renderTell(); clearTell();
  PLAY.base = cribStore().look || null;
  try { takeGame(await gameGet(), true); } catch (e) { if (!PLAY.loaded) $('#cbMain').innerHTML = '<p class="cbstatus">Can\'t reach the table right now. It will try again in a moment.</p>'; }
  playPoll(true);
}
function playPoll(on) {
  clearInterval(PLAY.pollT); PLAY.pollT = null;
  if (on) PLAY.pollT = setInterval(async () => {
    if (document.hidden || face !== 'play' || PLAY.busy) return;
    try { takeGame(await gameGet()); } catch (e) {}
  }, 2500);
}
function renderPlayOffline() {
  $('#cbMain').innerHTML = '<p class="cbstatus">Cribbage needs the shared calendar, so both phones can see the table. This calendar is saved on this phone only.</p>';
}

// ---------- the board and its pegs ----------
const pegCol = (w) => (w === me() ? 'mine' : 'theirs');
function buildBoard() {
  if (PLAY.boardFor === me() || !PLAY.A) return;
  const A = PLAY.A; PLAY.boardFor = me();
  $('#cbBoard').innerHTML = A.boardSVG(PLAY.geo, { a: me() === 'a' ? A.P.mine : A.P.theirs, b: me() === 'b' ? A.P.mine : A.P.theirs }, { [me()]: 'You', [them()]: nm(them()).slice(0, 12) });
  PLAY.pegsShown = null;
}
// a point along a lane at a fractional hole (121 is the moon)
function lanePos(w, x) {
  const geo = PLAY.geo; x = Math.max(0, Math.min(121, x));
  if (x > 120) { const [x0, y0] = geo.hole(w, 120), f = x - 120; return [x0 + (geo.C - x0) * f, y0 + (geo.C - y0) * f]; }
  const arm = w === 'a' ? geo.A : geo.B, k = Math.floor(x), f = x - k;
  return arm.at(arm.dist(k) + (arm.dist(Math.min(120, k + 1)) - arm.dist(k)) * f);
}
function drawPegs(pegs, moving) {
  const g = document.querySelector('#cbBoard .pegs'); if (!g) return;
  let h = '';
  for (const w of [them(), me()]) {
    const [front, back] = pegs[w], col = pegCol(w);
    const [bx, by] = lanePos(w, back), fx = moving && moving[w] != null ? moving[w] : front, [x, y] = lanePos(w, fx);
    h += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="5.8" fill="url(#peg-${col})" stroke="#0B1630" stroke-width="1.2" opacity=".8"/>`;
    h += `<circle class="halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" fill="url(#peg-halo)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.6" fill="url(#peg-${col})" stroke="#0B1630" stroke-width="1.4"/>`;
  }
  g.innerHTML = h;
}
// move each front peg hole by hole to its new place, then say how many it earned.
// stages: for the show, the pegs move once per count, in turn, as each count is said.
function movePegs(to, stages) {
  const from = PLAY.pegsShown || cribStore().pegs || to;
  PLAY.pegsShown = JSON.parse(JSON.stringify(to)); cribSave({ pegs: PLAY.pegsShown });
  if (!stages && PLAY.anim.until > performance.now()) return; // a count is still being pegged
  if (stages && stages.length && !calm.matches && !document.hidden && face === 'play') {
    const sid = (PLAY.anim.sid || 0) + 1; PLAY.anim.sid = sid; let prev = from;
    PLAY.anim.until = performance.now() + stages[stages.length - 1].at + 1800;
    drawPegs(from);
    for (const st of stages) {
      const a = prev, b = st.pegs; prev = b;
      setTimeout(() => { if (PLAY.anim.sid !== sid) return; pegStep(a, b); if (st.then) st.then(); }, st.at);
    }
    return;
  }
  PLAY.anim.until = 0; PLAY.anim.sid = (PLAY.anim.sid || 0) + 1;
  pegStep(from, to);
}
function pegStep(from, to) {
  const gains = {}; for (const w of 'ab') gains[w] = to[w][0] - from[w][0];
  const moving = Object.keys(gains).filter((w) => gains[w] > 0);
  if (!moving.length || calm.matches || document.hidden || face !== 'play') { drawPegs(to); return; }
  const t0 = performance.now(), dur = Math.min(1600, 260 + 60 * Math.max(...moving.map((w) => gains[w])));
  const id = (PLAY.anim.id || 0) + 1; PLAY.anim.id = id;
  const step = () => {
    if (PLAY.anim.id !== id) return;
    const f = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - f, 3), pos = {};
    for (const w of moving) pos[w] = from[w][0] + gains[w] * e;
    drawPegs(to, f < 1 ? pos : null);
    if (f < 1) requestAnimationFrame(step); else land();
  };
  const land = () => {
    if (PLAY.anim.landed === id) return; PLAY.anim.landed = id; drawPegs(to);
    for (const w of moving) popScore(w, gains[w], to[w][0]);
    tock(Math.max(...moving.map((w) => gains[w])) >= 6 ? 'chime' : 'tock');
  };
  requestAnimationFrame(step);
  setTimeout(() => { PLAY.anim.id === id && (PLAY.anim.id = id + 0.5); land(); }, dur + 80); // lands even where frames don't run
}
function popScore(w, n, at) {
  const g = document.querySelector('#cbBoard .pegs'); if (!g) return;
  const [x, y] = lanePos(w, at);
  g.insertAdjacentHTML('beforeend', `<text class="cbpop ${pegCol(w)}" x="${x.toFixed(1)}" y="${(y - 12).toFixed(1)}" text-anchor="middle">+${n}</text><circle class="cbripple ${pegCol(w)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/>`);
}

// a soft woodblock knock when pegs land; a higher chime for a big score. Off with one tap.
let actx = null;
function tock(kind) {
  if (cribStore().mute && kind !== 'warm') return;
  try {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; actx = new AC(); }
    if (navigator.audioSession) { try { navigator.audioSession.type = 'ambient'; } catch (e) {} }
    if (actx.state === 'suspended') actx.resume();
    if (kind === 'warm') return;
    const t = actx.currentTime, chime = kind === 'chime', notes = chime ? [1046, 1318, 1568] : [760];
    notes.forEach((f0, i) => {
      const o = actx.createOscillator(), gn = actx.createGain(), s = t + i * 0.09;
      o.type = chime ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f0, s); if (!chime) o.frequency.exponentialRampToValueAtTime(380, s + 0.08);
      gn.gain.setValueAtTime(0.0001, s); gn.gain.exponentialRampToValueAtTime(chime ? 0.12 : 0.22, s + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, s + (chime ? 0.7 : 0.13));
      o.connect(gn); gn.connect(actx.destination); o.start(s); o.stop(s + 0.8);
    });
  } catch (e) {}
}

// ---------- the table ----------
function cardBtn(c, { sel, dim, label, cls = '' } = {}) {
  return `<button class="cbc ${sel ? 'sel' : ''} ${dim ? 'dim' : ''} ${cls}" data-c="${c}" aria-pressed="${sel ? 'true' : 'false'}"><span class="vh">${PLAY.A.cardName(c)}${label ? ', ' + label : ''}</span>${PLAY.A.cardSVG(c, { hidden: true })}</button>`;
}
const cardImg = (c, cls = '') => `<span class="cbimg ${cls}">${PLAY.A.cardSVG(c)}</span>`;
const backImg = (cls = '') => `<span class="cbimg ${cls}">${PLAY.A.backSVG()}</span>`;

// A go, a thirty-one or an empty hand changes whose turn it is without anyone tapping, so the status
// line says what happened and what comes next, and keeps saying it until the next card is played.
function goNote(g) {
  const T = escH(nm(them())), n = g.peg.count, mine = g.peg.turn === me(), count = (w) => (Array.isArray(g.hands[w]) ? g.hands[w].length : g.hands[w]);
  if (!n) {
    const ev = g.events || []; let e = null;
    for (let i = ev.length - 1; i >= 0 && ev[i].kind !== 'play'; i--) if (ev[i].kind === 'go' && ev[i].pts || ev[i].why === 'thirty-one') { e = ev[i]; break; }
    if (!e) return null;
    const to = e.who === me() ? 'you' : T, next = `The count starts again at 0. <b>${mine ? 'You lead' : T + ' leads'}.</b>`;
    return e.kind === 'go' ? { tag: 'Go', head: `One point to ${to}.`, text: `Neither of you could play under 31. ${next}` } : { tag: '31', head: `Two points to ${to}.`, text: next };
  }
  const s = g.peg.said; if (!s) return null;
  if (s === me()) return count(s) ? { tag: 'Go', head: 'You can\'t play.', text: `Your cards would all pass 31. ${T} plays on from <b>${n}</b>.` } : { tag: 'Out', head: 'You\'re out of cards.', text: `${T} plays on from <b>${n}</b>.` };
  return count(s) ? { tag: 'Go', head: `${T} can't play.`, text: `Your turn again, from <b>${n}</b>.` } : { tag: 'Out', head: `${T} is out of cards.`, text: `Your turn again, from <b>${n}</b>.` };
}
function statusOf(g) {
  const T = escH(nm(them())), dealerMine = g.dealer === me();
  if (g.phase === 'discard') {
    let s = g.disc[me()].length ? `Waiting for ${T} to choose two for the crib.` : `Choose two cards for ${dealerMine ? 'your' : T + '\'s'} crib.`;
    if (!g.disc[me()].length) s += dealerMine ? ' Your crib counts for you, so keep the best four and give it something good.' : ` The crib counts for ${T}, so keep your best four and give it little.`;
    return s;
  }
  if (g.phase === 'peg') {
    const n = g.peg.count;
    const teach = cribStore().taught ? '' : ' Tap a card, then tap it again to play.';
    const note = goNote(g); if (note) return `<span class="cbgo"><b class="cbgob">${note.tag}</b> <span><strong>${note.head}</strong> ${note.text}</span></span>`;
    if (g.peg.turn === me()) return n ? `Your turn. The count is <b>${n}</b>.${teach}` : `Your lead.${teach}`;
    return `${T}'s turn. The count is <b>${n}</b>.`;
  }
  if (g.phase === 'show') return `The show. ${g.dealer === me() ? T + ' counts' : 'You count'} first, then ${g.dealer === me() ? 'you' : T}, then ${whose(g.dealer)} crib. ${g.dealer === me() ? `${T} deals next.` : '<b>Your deal next.</b>'}`;
  if (g.phase === 'done') {
    const w = g.winner, l = PLAY.C.other(w), lp = g.pegs[l][0], sk = lp < 61 ? ' A double skunk.' : lp < 91 ? ' A skunk!' : '';
    return `Final score ${g.pegs[w][0]} to ${lp}.${sk}`;
  }
  return '';
}

function eventsText(g) {
  const out = [], ev = g.events || [], A = PLAY.A;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.kind === 'discard') out.push(`${who2(e.who)} sent two to the crib.`);
    else if (e.kind === 'cut') out.push(`The cut card is the ${A.cardName(e.card)}.`);
    else if (e.kind === 'heels') out.push(`${e.who === me() ? 'You peg' : escH(nm(e.who)) + ' pegs'} two for his heels: the cut card is a jack.`);
    else if (e.kind === 'play') {
      const pts = []; while (ev[i + 1] && ev[i + 1].kind === 'peg' && ev[i + 1].card === e.card) { i++; pts.push(`${ev[i].why} for ${ev[i].pts}`); }
      out.push(`${who2(e.who)} played the ${A.cardName(e.card)}: ${e.count}${pts.length ? ', ' + pts.join(' and ') : ''}.`);
    } else if (e.kind === 'go' && !e.pts) out.push(`${who2(e.who)} ${e.who === me() ? 'say' : 'says'} go: no card fits under 31.`);
    else if (e.kind === 'go') out.push(`${who2(e.who)}: ${e.why}.`);
    else if (e.kind === 'show' || e.kind === 'crib') out.push(`${e.who === me() ? 'Your' : escH(nm(e.who)) + '\'s'} ${e.kind === 'crib' ? 'crib' : 'hand'}: ${e.pts}.`);
  }
  return out;
}

// the count said aloud, the traditional way
const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const inWords = (n) => (n <= 20 ? WORDS[n] : 'twenty-' + WORDS[n - 20]);
function recite(items) {
  if (!items.length) return ['Nineteen, as players say: nothing to count.'];
  let run = 0; return items.map((x) => {
    run += x.pts;
    if (x.why === 'fifteen') return `fifteen ${inWords(run)}`;
    return `${x.why.replace(/\d+/, (d) => inWords(+d))} is ${inWords(run)}`;
  });
}

function showHTML(g, still) {
  const seenHand = still || cribStore().showSeen === g.n * 1000 + g.hand; let delay = 0;
  return g.show.map((p, pi) => {
    const lines = recite(p.items), title = p.what === 'crib' ? `${p.who === me() ? 'Your' : escH(nm(p.who)) + '\'s'} crib` : `${p.who === me() ? 'Your' : escH(nm(p.who)) + '\'s'} hand`;
    const items = p.items.length ? p.items.map((x, i) => `<li class="cbitem" data-cards="${x.cards.join(' ')}" style="${seenHand ? '' : `animation-delay:${(delay += 0.35).toFixed(2)}s`}"><button class="link" data-part="${pi}">${lines[i]}</button></li>`).join('') : `<li class="cbitem">${lines[0]}</li>`;
    return `<section class="cbpart ${p.counted ? '' : 'uncounted'}" data-part="${pi}"><h2>${title} <b>${p.total}</b></h2>
      <div class="cbrow">${p.cards.map((c) => cardImg(c, 'sm')).join('')}<span class="cbplus">+</span>${cardImg(g.starter, 'sm starter')}</div>
      <ol class="cbrec">${items}</ol>${p.counted ? '' : '<p class="cbnote">Not counted: the game was won before this was reached.</p>'}</section>`;
  }).join('');
}

function renderPlay() {
  const g = PLAY.g, A = PLAY.A, C = PLAY.C, main = $('#cbMain'); if (!main || !A) return;
  buildBoard();
  const T = escH(nm(them()));
  $('#cbScore').innerHTML = g
    ? `<span class="cbs mine"><i></i>You <b>${g.pegs[me()][0]}</b></span><span class="cbto">game ${g.n} · to 121</span><span class="cbs theirs"><b>${g.pegs[them()][0]}</b> ${T}<i></i></span>`
    : `<span class="cbs mine"><i></i>You</span><span class="cbto">to 121</span><span class="cbs theirs">${T}<i></i></span>`;
  if (!g) {
    $('#cbCard').classList.remove('playing'); $('#cbSide').innerHTML = '';
    drawPegs({ a: [0, 0], b: [0, 0] }); PLAY.pegsShown = { a: [0, 0], b: [0, 0] };
    main.innerHTML = `<p class="cbstatus">Play cribbage together, live or one move at a time. The table waits: make your move whenever you open it, and ${T} sees it on their phone.</p>
      <div class="cbactions"><button class="primary" id="cbNew">Deal us in</button></div>`;
    $('#cbNew').onclick = () => playMove({ type: 'new' });
    renderTally(); return;
  }
  const key = g.n * 1000 + g.hand, store0 = cribStore(), freshShow = g.show && store0.showSeen !== key;
  movePegs(g.pegs, freshShow ? showStages(g, PLAY.pegsShown || store0.pegs) : null);
  $('#cbBoard').classList.toggle('won', g.phase === 'done');
  // during play the table sits beside the board, so your hand stays above the bar on a phone
  const playing = g.phase === 'discard' || g.phase === 'peg';
  $('#cbCard').classList.toggle('playing', playing);
  const mineHand = Array.isArray(g.hands[me()]) ? g.hands[me()] : [], theirN = typeof g.hands[them()] === 'number' ? g.hands[them()] : (g.hands[them()] || []).length;
  let h = '';
  if (g.hand === 1 && g.cutFor && g.phase === 'discard') h += `<p class="cbcut">${cardImg(g.cutFor[me()], 'xs')}${cardImg(g.cutFor[them()], 'xs')}<span>You cut the ${A.cardName(g.cutFor[me()])}, ${T} the ${A.cardName(g.cutFor[them()])}. ${g.dealer === me() ? 'Low card deals: you deal first, and the first crib is yours.' : `Low card deals: ${T} deals first, and the first crib is theirs.`}</span></p>`;
  h += awayHTML(g);
  h += `<p class="cbstatus" id="cbStatus" aria-live="polite">${statusOf(g)}</p>`;
  if (!playing) h += sinceHTML(g);
  if (g.phase === 'discard' || g.phase === 'peg') {
    const cribN = typeof g.crib === 'number' ? g.crib : g.crib.length;
    let pile = '';
    if (g.phase === 'peg') {
      const round = g.peg.played.filter((p) => p.round === g.peg.goes), prev = round.length ? [] : g.peg.played.filter((p) => p.round === g.peg.goes - 1);
      pile = (round.length ? round : prev).map((p, i, arr) => `<span class="cbpile ${pegCol(p.who)} ${round.length ? '' : 'old'} ${i === arr.length - 1 && round.length ? 'fresh' : ''}" style="--i:${i}">${PLAY.A.cardSVG(p.card)}</span>`).join('');
      if (!round.length && prev.length) pile += '<span class="cbreset">back to 0</span>';
    }
    $('#cbSide').innerHTML = `<div class="cbcount"><span class="cblabel">Count</span><b>${g.phase === 'peg' ? g.peg.count : '·'}</b></div>
      <div class="cbpair"><div class="cbdeck"><span class="cblabel">Cut${g.starter ? ` <b class="cbcutn">${A.short(g.starter)}</b>` : ' card'}</span>${g.starter ? cardImg(g.starter, 'sm starter') : backImg('sm starter')}</div>
      <div class="cbcrib"><span class="cblabel">${g.dealer === me() ? 'Your' : T + '\'s'} crib</span>${cribN ? backImg('sm') : '<span class="cbempty"></span>'}<span class="cbn">${cribN}/4</span></div></div>
      <div class="cbopp" aria-label="${T} holds ${theirN} ${theirN === 1 ? 'card' : 'cards'}">${Array.from({ length: theirN }, () => backImg('xs')).join('')}<span>${T} · ${theirN}</span></div>`;
    if (g.phase === 'peg') h += `<div class="cbtable"><div class="cbpiles" role="group" aria-label="On the table">${pile}</div></div>`;
    const myTurn = g.phase === 'peg' && g.peg.turn === me(), can = myTurn ? C.playable(g, me()) : [];
    const discarding = g.phase === 'discard' && !g.disc[me()].length;
    h += `<div class="cbdock"><div class="cbhand ${discarding || myTurn ? 'live' : ''}" id="cbHand">${mineHand.map((c) => cardBtn(c, { sel: PLAY.sel.includes(c), dim: myTurn && !can.includes(c), label: myTurn && !can.includes(c) ? 'too high for the count' : '' })).join('')}</div>`;
    if (discarding) h += `<div class="cbactions"><button class="primary" id="cbGo" ${PLAY.sel.length === 2 && !PLAY.busy ? '' : 'disabled'}>${PLAY.sel.length === 2 ? `Send these two to ${g.dealer === me() ? 'your' : T + '\'s'} crib` : `Choose ${2 - PLAY.sel.length} more`}</button></div>`;
    else if (myTurn) h += `<div class="cbactions"><button class="primary" id="cbGo" ${PLAY.sel.length === 1 && !PLAY.busy ? '' : 'disabled'}>${PLAY.sel.length === 1 ? `Play the ${A.cardName(PLAY.sel[0])}` : 'Choose a card'}</button></div>`;
    h += '</div>' + sinceHTML(g);
  } else $('#cbSide').innerHTML = '';
  if (g.phase === 'show' || (g.phase === 'done' && g.show)) h += `<div class="cbshow" data-src="cur">${showHTML(g)}</div>`;
  if (g.phase === 'show') h += `<div class="cbactions"><button class="primary" id="cbNext" ${PLAY.busy ? 'disabled' : ''}>${PLAY.C.other(g.dealer) === me() ? 'Your deal: deal the next hand' : 'Deal the next hand'}</button></div>`;
  if (g.phase === 'done') {
    const won = g.winner === me();
    h = h.replace('<p class="cbstatus" id="cbStatus"', `<p class="cbwin ${won ? 'mine' : 'theirs'}">${won ? 'You win!' : `${T} wins!`}</p><p class="cbstatus" id="cbStatus"`);
    h += `<p class="cbgg">${won ? `A good game deserves a good word. ${T} played it with you.` : `Well played, both of you. The moon is ${T}'s, this time.`}</p>`;
    h += `<div class="cbactions cbstack"><button class="primary" id="cbAgain" ${PLAY.busy ? 'disabled' : ''}>Play again</button><button class="soft" id="cbGG">Send a heartbeat: good game</button></div>`;
  }
  const log = eventsText(g);
  if (log.length) h += `<details class="cblog" id="cbLog"${cribStore().logOpen ? ' open' : ''}><summary>This hand, move by move</summary><ol>${log.slice().reverse().map((x) => `<li>${x}</li>`).join('')}</ol></details>`;
  main.innerHTML = h;
  if (g.phase === 'show' || g.phase === 'done') cribSave({ showSeen: key });
  if (g.phase === 'done') cribSave({ ended: g.n });
  if (g.phase === 'done' && cribStore().cheered !== g.n) { cribSave({ cheered: g.n }); cheer(g.winner === me()); }
  // a game the other phone finished and moved past: cheer it here too, once
  if (g.last && !g.last.setAside && g.last.winner && cribStore().cheered !== g.last.n && cribStore().ended !== g.last.n) { cribSave({ cheered: g.last.n }); cheer(g.last.winner === me()); }
  cribSave({ look: { key, len: (g.events || []).length } });
  wirePlay(g);
  renderTally();
}

function wirePlay(g) {
  const hand = $('#cbHand');
  if (hand) hand.onclick = (e) => {
    const b = e.target.closest('.cbc'); if (!b || PLAY.busy) return; const c = b.dataset.c;
    if (g.phase === 'discard' && !g.disc[me()].length) {
      PLAY.sel = PLAY.sel.includes(c) ? PLAY.sel.filter((x) => x !== c) : [...PLAY.sel, c].slice(-2);
      renderPlay(); return;
    }
    if (g.phase === 'peg' && g.peg.turn === me()) {
      if (!PLAY.C.playable(g, me()).includes(c)) { toast(`That would take the count past 31. ${g.peg.count + PLAY.C.val(c)} is too many.`); return; }
      if (PLAY.sel[0] === c) { playMove({ type: 'play', card: c }); return; }
      PLAY.sel = [c]; renderPlay(); return;
    }
    if (g.phase === 'discard') toast(`Waiting for ${nm(them())} to choose for the crib.`);
    else if (g.phase === 'peg') toast(`It's ${nm(them())}'s turn.`);
  };
  const go = $('#cbGo');
  if (go) go.onclick = () => {
    if (g.phase === 'discard' && PLAY.sel.length === 2) playMove({ type: 'discard', cards: PLAY.sel.slice() });
    else if (g.phase === 'peg' && PLAY.sel.length === 1) playMove({ type: 'play', card: PLAY.sel[0] });
  };
  if ($('#cbNext')) $('#cbNext').onclick = () => playMove({ type: 'next', hand: g.hand });
  if ($('#cbAgain')) $('#cbAgain').onclick = () => playMove({ type: 'new' });
  if ($('#cbGG')) $('#cbGG').onclick = async () => {
    try { await api('POST', { action: 'touch', who: me() }); toast(`A heartbeat is on its way to ${nm(them())}. Good game.`); $('#cbGG').disabled = true; } catch (e) { toast('That didn\'t send. Try again in a moment.'); }
  };
  if ($('#cbAwayOk')) $('#cbAwayOk').onclick = () => { const a = $('#cbAwayOk').dataset; cribSave(a.kind === 'prev' ? { showSeen: +a.key } : { lastSeen: +a.key }); renderPlay(); };
  if ($('#cbLog')) $('#cbLog').ontoggle = () => cribSave({ logOpen: $('#cbLog').open });
  // tap a line of the count to light up the cards it counts
  for (const part of document.querySelectorAll('.cbpart')) part.onclick = (e) => {
    const li = e.target.closest('.cbitem'); if (!li || !li.dataset.cards) return;
    const sd = part.closest('.cbshow').dataset.src, src = sd === 'prev' ? g.prev : sd === 'last' ? g.last : g;
    const cs = li.dataset.cards.split(' '), p = src.show[+part.dataset.part], all = [...p.cards, src.starter];
    part.querySelectorAll('.cbrow .cbimg').forEach((el, i) => el.classList.toggle('lit', cs.includes(all[i])));
    part.querySelectorAll('.cbitem').forEach((x) => x.classList.toggle('on', x === li));
  };
}

function stillLegal(m) {
  const g = PLAY.g; if (!g) return m.type === 'new';
  if (m.type === 'discard') return g.phase === 'discard' && !g.disc[me()].length && m.cards.every((c) => Array.isArray(g.hands[me()]) && g.hands[me()].includes(c));
  if (m.type === 'play') return g.phase === 'peg' && g.peg.turn === me() && PLAY.C.playable(g, me()).includes(m.card);
  if (m.type === 'next') return g.phase === 'show' && g.hand === m.hand;
  return false;
}
async function playMove(m) {
  if (PLAY.busy) return; PLAY.busy = true;
  tock('warm'); // wakes the sound on iPhone, which only allows it after a tap
  if (m.type === 'play') { const el = document.querySelector(`#cbHand .cbc[data-c="${m.card}"]`); if (el) el.classList.add('going'); }
  try {
    let { status, j } = await gamePost(m);
    if (status === 409 && j && 'game' in j) { takeGame(j); if (stillLegal(m)) ({ status, j } = await gamePost(m)); }
    if (status === 200) { PLAY.sel = []; if (m.type === 'play') cribSave({ taught: true }); takeGame(j); if (PLAY.g) PLAY.base = { key: PLAY.g.n * 1000 + PLAY.g.hand, len: (PLAY.g.events || []).length }; awaySeen(); }
    else if (j && 'game' in j) {
      takeGame(j, true);
      const dealt = m.type === 'next' && PLAY.g && (PLAY.g.hand !== m.hand || PLAY.g.phase !== 'show');
      if (!dealt) toast(status === 409 ? (m.type === 'new' ? 'A game is already on the table.' : `${nm(them())} moved first. The table is up to date; make your move again.`) : (j.error || 'That move isn\'t allowed.'));
    } else toast('That didn\'t go through. Try again in a moment.');
  } catch (e) { toast('Couldn\'t reach the table. Your move wasn\'t sent; try again.'); }
  finally { PLAY.busy = false; if (PLAY.g || m.type === 'new') renderPlay(); }
}

// ---------- catching up: what happened while you weren't looking ----------
function awayHTML(g) {
  const T = escH(nm(them())), st = cribStore();
  const L = g.last;
  if (L && L.setAside && L.by !== me() && st.lastSeen !== L.n) {
    return `<section class="cbaway"><h2>While you were away</h2><p>${T} set game ${L.n} aside at ${L.pegs[me()]} to ${L.pegs[them()]} (you first) and dealt a new one. It's noted in the scorecard.</p><button class="soft" id="cbAwayOk" data-kind="last" data-key="${L.n}">Got it</button></section>`;
  }
  if (L && !L.setAside && st.ended !== L.n && st.lastSeen !== L.n) {
    const won = L.winner === me(), lp = L.pegs[PLAY.C.other(L.winner)], sk = lp < 61 ? ' A double skunk.' : lp < 91 ? ' A skunk!' : '';
    return `<section class="cbaway"><h2>While you were away</h2><p class="cbwin ${won ? 'mine' : 'theirs'}">${won ? `You won game ${L.n}!` : `${T} won game ${L.n}.`}</p><p>Final score ${L.pegs[L.winner]} to ${lp}.${sk} ${T} dealt a new game.</p>
      ${L.show ? `<details><summary>The last count</summary><div class="cbshow" data-src="last">${showHTML({ ...L, n: L.n }, true)}</div></details>` : ''}
      <button class="soft" id="cbAwayOk" data-kind="last" data-key="${L.n}">Got it</button></section>`;
  }
  const P = g.prev, pk = P ? g.n * 1000 + P.hand : 0;
  if (P && P.show && (st.showSeen || 0) < pk && g.phase !== 'show') {
    const part = (p) => `${p.what === 'crib' ? (p.who === me() ? 'your crib' : `${T}'s crib`) : p.who === me() ? 'you' : T} ${p.total}`;
    return `<details class="cbaway"><summary>While you were away, hand ${P.hand} was counted: ${P.show.map(part).join(', ')}.</summary>
      <div class="cbshow" data-src="prev">${showHTML({ ...P, n: g.n }, true)}</div>
      <button class="soft" id="cbAwayOk" data-kind="prev" data-key="${pk}">Got it</button></details>`;
  }
  return '';
}
// your move, or dismissing, marks the catch-up as seen
function awaySeen() {
  const g = PLAY.g; if (!g) return;
  if (g.prev) cribSave({ showSeen: Math.max(cribStore().showSeen || 0, g.n * 1000 + g.prev.hand) });
  if (g.last) cribSave({ lastSeen: g.last.n });
}
// the other player's moves since this phone last looked (or since your last move)
function sinceHTML(g) {
  const b = PLAY.base, key = g.n * 1000 + g.hand; if (!b) return '';
  const from = b.key === key ? b.len : b.key < key ? 0 : (g.events || []).length;
  const theirs = (g.events || []).slice(from).filter((e) => e.who === them() && !['cut', 'show', 'crib'].includes(e.kind));
  if (!theirs.length || (b.key !== key && g.phase === 'discard' && theirs.every((e) => e.kind === 'discard'))) return '';
  const lines = eventsText({ events: theirs }).slice(-4);
  return `<div class="cbsince"><b>Since you last looked</b><ul>${lines.map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
}
// the show pegged count by count: pegging first, then each hand and the crib, timed to its lines
function showStages(g, from) {
  if (!from || !g.show) return null;
  const to = g.pegs, gain = { a: 0, b: 0 };
  for (const p of g.show) if (p.counted) gain[p.who] += p.total;
  const cur = { a: from.a.slice(), b: from.b.slice() }, put = (w, n) => { if (n > cur[w][0]) { cur[w] = [n, cur[w][0]]; } };
  for (const w of 'ab') { if (to[w][0] - gain[w] < from[w][0]) return null; put(w, to[w][0] - gain[w]); }
  const out = [{ at: 0, pegs: { a: cur.a.slice(), b: cur.b.slice() } }]; let lines = 0;
  g.show.forEach((p, i) => {
    lines += Math.max(1, p.items.length);
    if (!p.counted || !p.total) return;
    put(p.who, cur[p.who][0] + p.total);
    out.push({ at: 400 + lines * 350, pegs: { a: cur.a.slice(), b: cur.b.slice() }, then: () => bigHand(p) });
    void i;
  });
  out[out.length - 1].pegs = JSON.parse(JSON.stringify(to));
  return out;
}
// big moments get their own line, a chime and stars from the moon
function moment(text, big, quiet) {
  const b = $('#cbBoard'); if (!b) return;
  b.querySelectorAll('.cbmoment').forEach((x) => x.remove());
  const m = document.createElement('div'); m.className = 'cbmoment' + (big ? ' big' : ''); m.setAttribute('role', 'status'); m.textContent = text; b.append(m);
  setTimeout(() => m.remove(), big ? 4200 : 3000);
  if (quiet) tock('chime');
  else if (!calm.matches) { cheer(false, big ? 30 : 14); }
  else tock('chime');
}
function bigHand(p) {
  const whose2 = p.what === 'crib' ? (p.who === me() ? 'Your crib' : `${nm(p.who)}'s crib`) : p.who === me() ? 'Your hand' : `${nm(p.who)}'s hand`;
  if (p.total === 29) moment(`Twenty-nine! ${whose2} is the perfect hand.`, true);
  else if (p.total >= 20) moment(`${whose2}: ${inWords(p.total)}!`, p.total >= 24);
}
function moments(evs) {
  for (const e of evs) {
    const mine = e.who === me(), w = mine ? 'You' : nm(e.who);
    if (e.kind === 'go' && !e.pts) moment(`Go! ${mine ? 'You can\'t' : w + ' can\'t'} play.`, false, true);
    else if (e.kind === 'go' && e.why === 'one for the go') moment(`Go! One point ${mine ? 'to you' : 'to ' + w}.`, false, true);
    else if (e.kind === 'heels') moment(`His heels! ${w} ${mine ? 'peg' : 'pegs'} two.`);
    else if (e.kind === 'peg' && e.why === 'thirty-one') moment(`Thirty-one for two, ${mine ? 'to you' : 'to ' + w}.`);
    else if (e.kind === 'peg' && e.why === 'four of a kind') moment(`Four of a kind: twelve, ${mine ? 'to you' : 'to ' + w}!`, true);
    else if (e.kind === 'peg' && e.why === 'three of a kind') moment(`Three of a kind: six, ${mine ? 'to you' : 'to ' + w}.`);
  }
}

function cheer(won, n = 26) {
  const b = $('#cbBoard'); if (!b || calm.matches) return;
  let h = ''; for (let i = 0; i < n; i++) h += `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * 0.9).toFixed(2)}s;--s:${(0.6 + Math.random() * 0.9).toFixed(2)}"></i>`;
  const s = document.createElement('div'); s.className = 'cbstars'; s.innerHTML = h; b.append(s); setTimeout(() => s.remove(), 3200);
  tock('chime'); if (won) setTimeout(() => tock('chime'), 380);
}

function renderPresence() {
  const p = $('#cbPres'); if (!p) return;
  const T = nm(them()), at = (PLAY.seen && PLAY.seen[them()]) || 0, ago = Date.now() - PLAY.skew - at;
  if (!PLAY.loaded) { p.textContent = ''; return; }
  p.classList.toggle('here', at && ago < 20000);
  p.textContent = !at ? `${T} hasn't opened the game yet.` : ago < 20000 ? `${T} is at the table now.` : ago < 3600e3 ? `${T} looked in ${Math.max(1, Math.round(ago / 60000))} min ago.` : ago < 86400e3 ? `${T} looked in ${Math.round(ago / 3600e3)} h ago.` : `${T} last looked in ${Math.round(ago / 86400e3)} days ago.`;
}

function renderTally() {
  const el = $('#cbTally'); if (!el) return;
  const g = PLAY.g, rec = g ? g.record : [], T = escH(nm(them()));
  const wins = (w) => rec.filter((r) => r.winner === w).length, sk = (w) => rec.filter((r) => r.winner === w && r.skunk).length;
  let h = `<div class="cbwins"><div class="mine"><b>${wins(me())}</b><span>${wins(me()) === 1 ? 'game' : 'games'} to you${sk(me()) ? ` · ${sk(me())} skunk${sk(me()) > 1 ? 's' : ''}` : ''}</span></div><div class="theirs"><b>${wins(them())}</b><span>to ${T}${sk(them()) ? ` · ${sk(them())} skunk${sk(them()) > 1 ? 's' : ''}` : ''}</span></div></div>`;
  if (g) {
    h += `<p class="cbbest">Best hand so far: you ${g.best[me()] || 0}, ${T} ${g.best[them()] || 0}. The highest possible is 29.</p>`;
    const rows = g.tally.map((t) => {
      const c = (w) => t.peg[w] + t.show[w] + (t.dealer === w ? t.heels + t.crib : 0);
      return `<tr><td>${t.hand}</td><td>${t.dealer === me() ? 'You' : T}</td><td>${t.peg[me()]} · ${t.show[me()]}${t.dealer === me() ? ` · ${t.crib + t.heels}` : ''}</td><td>${t.peg[them()]} · ${t.show[them()]}${t.dealer === them() ? ` · ${t.crib + t.heels}` : ''}</td><td><b>${c(me())}</b>–<b>${c(them())}</b></td></tr>`;
    }).join('');
    h += `<table class="cbtab"><caption>Game ${g.n}, hand by hand: pegging · hand · crib</caption><thead><tr><th>Hand</th><th>Deals</th><th>You</th><th>${T}</th><th>Points</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  const when = (r) => new Date(r.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  if (rec.length) h += `<ol class="cbgames" reversed>${rec.slice().reverse().slice(0, 30).map((r) => r.setAside
    ? `<li>Game ${r.n}: set aside by ${r.by === me() ? 'you' : T} at ${r[me()]} to ${r[them()]} (you first) · ${r.hands} ${r.hands === 1 ? 'hand' : 'hands'} · ${when(r)}</li>`
    : `<li>Game ${r.n}: <b>${r.winner === me() ? 'you' : T}</b>, ${r[r.winner]} to ${r[r.winner === 'a' ? 'b' : 'a']}${r.skunk === 2 ? ', a double skunk' : r.skunk ? ', a skunk' : ''} · ${r.hands} hands · ${when(r)}</li>`).join('')}</ol>`;
  else h += '<p class="cbbest">Finished games will be listed here.</p>';
  el.innerHTML = h;
}

$('#cbSound').addEventListener('click', () => { const m = !cribStore().mute; cribSave({ mute: m }); $('#cbSound').setAttribute('aria-pressed', m ? 'false' : 'true'); $('#cbSound').textContent = m ? 'Sound off' : 'Sound on'; if (!m) tock('tock'); });
$('#cbOver').addEventListener('click', () => {
  if (!PLAY.g || PLAY.g.phase === 'done') { playMove({ type: 'new' }); return; }
  if (confirm(`Start a new game? This one is set aside at ${PLAY.g.pegs[me()][0]} to ${PLAY.g.pegs[them()][0]} and noted in the scorecard, and ${nm(them())} will see that you set it aside.`)) playMove({ type: 'new', over: true });
});
{ const m = !!cribStore().mute; $('#cbSound').setAttribute('aria-pressed', m ? 'false' : 'true'); $('#cbSound').textContent = m ? 'Sound off' : 'Sound on'; }

// ----- notices: each phone asks for cribbage turns, for answers to the day's question, or both -----
const LS_TELL = 'ourdays.notices', TELL = { key: null, sub: null, busy: false };
const tellCan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const tellApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const tellIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const tellBytes = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function tellKey() {
  if (TELL.key == null) { const r = await fetch('/api/couple', { headers: { 'x-couple': couple.code, 'x-part': 'push' } }); if (!r.ok) throw new Error('push ' + r.status); TELL.key = (await r.json()).key || ''; }
  return TELL.key;
}
// what this phone asked for; a phone signed up before there were two kinds asked for turns
const tellKinds = () => { const v = store.get(LS_TELL); return { turns: !!v && v.turns !== false, asks: !!(v && v.asks) }; };
const tellSig = (sub, k) => [couple.code, me(), sub.endpoint, +k.turns, +k.asks].join('|');
const TELL_HOW = () => (!tellCan() ? (tellIOS() && !tellApp() ? 'On an iPhone, notices come through the Home Screen app. Add Our days to your Home Screen (Settings and sharing, on the Keepsake face, has the steps) and open it from there.' : 'This browser can\'t show notices. On an iPhone they need iOS 16.4 or later.') : Notification.permission === 'denied' ? 'Notices are blocked on this phone. To allow them, open your phone\'s Settings, then Notifications, then Our days.' : '');
let askHow = false;
function renderAskTell() {
  const box = $('#askTell'); if (!couple || couple.local || !TELL.key) { box.hidden = true; return; }
  const on = !!TELL.sub && tellKinds().asks && !TELL_HOW(), T = nm(them());
  $('#askTellT').textContent = on ? `This phone gets a notice when ${T} answers.` : askHow ? TELL_HOW() : '';
  $('#askTellOn').textContent = `Tell me when ${T} answers`; $('#askTellOn').hidden = on; $('#askTellTest').hidden = $('#askTellOff').hidden = !on;
  for (const id of ['#askTellOn', '#askTellTest', '#askTellOff']) $(id).disabled = TELL.busy;
  box.hidden = false;
}
async function renderTell() {
  await renderTurnTell(); renderAskTell();
}
async function renderTurnTell() {
  const card = $('#cbTell'); if (!couple || couple.local) { card.hidden = true; return; }
  try { if (!(await tellKey())) { card.hidden = true; return; } } catch (e) { card.hidden = true; return; }
  if (tellCan() && !TELL.busy) { try { const reg = await navigator.serviceWorker.getRegistration('/'); TELL.sub = reg ? await reg.pushManager.getSubscription() : null; } catch (e) { TELL.sub = null; } }
  const on = !!TELL.sub && tellKinds().turns, T = nm(them()), say = (t) => { $('#cbTellText').textContent = t; };
  let offer = false;
  if (TELL_HOW()) say(TELL_HOW());
  else if (on) say(`On for this phone. You'll hear when ${T} has played and it's your move, and not while the table is open in front of you.`);
  else { say(`Get a notice on this phone when ${T} has played and it's your move. ${T} can turn theirs on too, on their own phone.`); offer = true; }
  $('#cbTellOn').hidden = !offer; $('#cbTellTest').hidden = $('#cbTellOff').hidden = !on || Notification.permission === 'denied'; $('#cbTellOn').disabled = $('#cbTellTest').disabled = $('#cbTellOff').disabled = TELL.busy; card.hidden = false;
}
// keep the server's copy right: the phone can change hands in Settings, or be given a new endpoint
async function syncTell() {
  if (!couple || couple.local || !tellCan() || !store.get(LS_TELL) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/'), sub = reg && (await reg.pushManager.getSubscription()); if (!sub) return;
    const k = tellKinds(), sig = tellSig(sub, k); if (store.get(LS_TELL).sig === sig) return;
    await api('POST', { action: 'push', who: me(), sub: sub.toJSON(), ...k }); store.set(LS_TELL, { sig, ...k });
  } catch (e) {}
}
async function tellBusy(f) { if (TELL.busy) return; TELL.busy = true; renderTell(); try { await f(); } finally { TELL.busy = false; renderTell(); } }
function tellOn(kind, done) {
  const asked = Notification.requestPermission(); // first, while the tap still counts
  tellBusy(async () => {
    try {
      if ((await asked) !== 'granted') return;
      await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: tellBytes(await tellKey()) }));
      const k = { ...tellKinds(), [kind]: true };
      await api('POST', { action: 'push', who: me(), sub: sub.toJSON(), ...k });
      TELL.sub = sub; store.set(LS_TELL, { sig: tellSig(sub, k), ...k }); toast(done);
    } catch (e) { toast('Couldn\'t turn notices on. Check the connection and try again.'); }
  });
}
// turning one kind off leaves the other alone; with neither left, the phone signs off altogether
const tellStop = (kind, done) => tellBusy(async () => {
  const k = { ...tellKinds(), [kind]: false };
  if (!k.turns && !k.asks) { await tellOff(); toast(done); return; }
  try { await api('POST', { action: 'push', who: me(), sub: TELL.sub.toJSON(), ...k }); store.set(LS_TELL, { sig: tellSig(TELL.sub, k), ...k }); toast(done); }
  catch (e) { toast('Couldn\'t turn that off. Check the connection and try again.'); }
});
const tellTest = (kind) => tellBusy(async () => {
  try { await api('POST', { action: 'pushtest', who: me(), endpoint: TELL.sub.endpoint, kind }); toast('Sent. It should arrive in a few seconds.'); }
  catch (e) { toast(e.status === 404 ? 'This phone has dropped off the list. Turn notices off and on again.' : 'The test couldn\'t be sent. Try again in a moment.'); }
});
$('#cbTellOn').addEventListener('click', () => tellOn('turns', 'Turn notices are on for this phone.'));
$('#cbTellTest').addEventListener('click', () => tellTest('turns'));
$('#cbTellOff').addEventListener('click', () => tellStop('turns', 'Turn notices are off for this phone.'));
$('#askTellOn').addEventListener('click', () => { if (TELL_HOW()) { askHow = true; renderAskTell(); return; } tellOn('asks', `You'll get a notice when ${nm(them())} answers.`); });
$('#askTellTest').addEventListener('click', () => tellTest('asks'));
$('#askTellOff').addEventListener('click', () => tellStop('asks', 'Question notices are off for this phone.'));
async function tellOff() {
  let sub = TELL.sub; if (!sub && tellCan()) { try { const reg = await navigator.serviceWorker.getRegistration('/'); sub = reg && (await reg.pushManager.getSubscription()); } catch (e) {} }
  store.del(LS_TELL); TELL.sub = null;
  if (sub) { try { await api('POST', { action: 'unpush', endpoint: sub.endpoint }); } catch (e) {} try { await sub.unsubscribe(); } catch (e) {} }
}
// leaving the table: say so, so the next move is worth a notice
function leaveTable() {
  if (!couple || couple.local || !PLAY.g) return;
  fetch('/api/couple', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', 'x-couple': couple.code }, body: JSON.stringify({ action: 'leave', who: me() }) }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden && typeof face !== 'undefined' && face === 'play') leaveTable(); });
// the page a notice points to is open: that notice has done its job, and the badge goes with the last one
async function clearTell(tag = 'cribbage') {
  try {
    const reg = tellCan() && (await navigator.serviceWorker.getRegistration('/')); if (!reg) return;
    const all = await reg.getNotifications(); for (const n of all) if (n.tag === tag) n.close();
    if (navigator.clearAppBadge && all.every((n) => n.tag === tag)) navigator.clearAppBadge().catch(() => {});
  } catch (e) {}
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
  const to = e.data && e.data.go; if (!settings || !['play', 'day'].includes(to)) return;
  if (to === 'day' && sel !== tkey) select(tkey, true);
  if (face !== to) turn(to);
});

// ---------- the sketchbook: doodle together, and the pet love book ----------
// One page both phones draw on, in page units (1000 wide, 1333 tall). Each line is sent when the
// finger lifts and lands on the page it was drawn on; the other phone looks every second and a half
// while the page is open and draws new lines in the way they were drawn. "Turn the page" keeps the
// finished one for the keepsake. The pet love book holds one photo each a day, as taped polaroids.
const LS_SK = 'ourdays.sketch', PW = 1000, PH = 1333;
// in rainbow order, then pink, brown and black. Lines keep their own colour, so this list can change freely.
const INKS = [['#C8452D', 'Vermilion'], ['#E77F2E', 'Persimmon'], ['#B07A1E', 'Gold'], ['#EFC233', 'Sunflower'], ['#6C9A36', 'Leaf'], ['#2A6B4F', 'Moss'], ['#2F7F9A', 'Sea'],
  ['#5E9BD6', 'Sky'], ['#14386B', 'Prussian blue'], ['#7A5BA6', 'Lilac'], ['#C0566B', 'Rose'], ['#E58FA0', 'Blush'], ['#6B4A32', 'Walnut'], ['#23211F', 'Sumi black']];
const FIRST_INK = { a: '#14386B', b: '#B07A1E' };
const NIBS = [[6, 'Fine pen', 8], [16, 'Bold pen', 14], [42, 'Watercolour wash', 0]];
const TAPES = ['#C99B4A', '#9DB8D9', '#D99AA5', '#8FBF9F', '#C9B6E4'];
let doodleB = null, petList = [], petsKnown = false;
const SK = { undone: new Set(), inflight: false, tab: 'doodle', page: 0, pages: [], strokes: [], ids: new Set(), since: 0, skew: 0, pend: [], sending: false, pollT: null, live: null, queue: [], animating: false, loaded: false, thumbs: new Map(), upl: false, dev: new Set() };
const skStore = () => { const all = store.get(LS_SK) || {}; return (couple && all[couple.code]) || {}; };
const skSave = (o) => { if (!couple) return; const all = store.get(LS_SK) || {}; all[couple.code] = Object.assign({}, all[couple.code] || {}, o); store.set(LS_SK, all); };
const petOf = (day, w) => petList.find((p) => p.day === day && p.who === w) || null;
const hexOk = (c) => /^#[0-9A-Fa-f]{6}$/.test(c);
function skAgo(t) {
  const s = Math.max(0, (Date.now() - SK.skew - t) / 1000);
  if (s < 50) return 'just now'; if (s < 3000) return `${Math.round(s / 60) || 1} minute${Math.round(s / 60) > 1 ? 's' : ''} ago`;
  if (s < 72000) return `${Math.round(s / 3600)} hour${Math.round(s / 3600) > 1 ? 's' : ''} ago`;
  const d = Math.round(s / 86400); return d <= 1 ? 'yesterday' : `${d} days ago`;
}

// what the main state says: called from absorb on every refresh
function skAbsorb(state) {
  doodleB = state.doodle && typeof state.doodle === 'object' ? state.doodle : null;
  const before = petOf(tkey, them());
  petList = Array.isArray(state.pets) ? state.pets.filter((p) => p && okKey(p.day) && (p.who === 'a' || p.who === 'b')).map((p) => ({ day: p.day, who: p.who, caption: String(p.caption || '').slice(0, 140), at: Number(p.at) || 0, w: +p.w || 4, h: +p.h || 5 })) : [];
  const now = petOf(tkey, them());
  if (petsKnown && now && (!before || before.at !== now.at) && !(skStore().seenP || []).includes(tkey + '|' + now.at)) {
    if (typeof face !== 'undefined' && face === 'sketch' && SK.tab === 'pets') renderPets();
    else setTimeout(() => toast(`${nm(them())} added today's pet photo to your book.`), 400);
  }
  petsKnown = true;
  skReacts(state);
  if (typeof face !== 'undefined' && face === 'sketch' && SK.tab === 'doodle' && doodleB && SK.loaded && doodleB.page !== SK.page) loadDoodle(false).catch(() => {});
}
function skNeedsLook() {
  const s = skStore();
  if (doodleB && doodleB.last && (doodleB.last[them()] || 0) > (s.seenD || 0)) return true;
  const tp = petOf(tkey, them());
  if (touchKinds[them()] === 'paw' && (touches[them()] || 0) > (s.seenPaw || 0) && !petOf(tkey, me()) && Date.now() - touches[them()] < 36 * 3600e3) return true;
  return !!tp && !(s.seenP || []).includes(tkey + '|' + tp.at);
}
function skSummary() {
  const bits = [];
  if (doodleB) {
    const t = doodleB.last && doodleB.last[them()];
    bits.push(`Page ${doodleB.page}` + (t ? `, ${nm(them())} drew ${skAgo(t)}` : doodleB.count ? '' : ', blank'));
  }
  const n = [me(), them()].filter((w) => petOf(tkey, w)).length;
  bits.push(n === 2 ? "both pets are in today's book" : n ? `${petOf(tkey, me()) ? 'your' : nm(them()) + "'s"} pet is in today's book` : "today's pet page is open");
  const sk = petStreak().n; if (sk >= 2) bits.push(`${sk}-day pet streak`);
  return bits.join(' · ');
}

// ----- face and tabs -----
function openSketch() {
  if (!couple || couple.local) {
    $('#sbWho').textContent = 'The sketchbook needs the shared calendar, so both phones see the same page. This calendar is saved on this phone only.';
    $('#sbToday').innerHTML = '<p class="sbempty">The pet love book needs the shared calendar too.</p>'; return;
  }
  const st = skStore();
  if (Array.isArray(st.pend) && !SK.pend.length) {
    // lines drawn but not yet sent when the app closed: back on the page, and on their way again
    SK.pend = st.pend.filter((x) => x && x.id && typeof x.pts === 'string' && x.who === me()).map((x) => Object.assign(x, { pending: true }));
    for (const x of SK.pend) if (!SK.ids.has(x.id)) { SK.strokes.push(x); SK.ids.add(x.id); }
  }
  skTab(SK.tab);
}
function skTab(t, focus) {
  SK.tab = t;
  for (const [id, name] of [['#sbTabD', 'doodle'], ['#sbTabP', 'pets']]) { const b = $(id), on = name === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }
  $('#sbDoodle').hidden = t !== 'doodle'; $('#sbPets').hidden = t !== 'pets';
  if (focus) $(t === 'doodle' ? '#sbTabD' : '#sbTabP').focus();
  renderSbSound();
  if (t === 'doodle') {
    buildTools(); sizeCanvas();
    (SK.loaded ? loadDoodle(false) : loadDoodle(true)).catch(() => { if (!SK.loaded) $('#sbWho').textContent = 'Can\'t reach the page right now. It will try again in a moment.'; });
    skPoll(true);
  } else { skPoll(false); renderPets(); }
  renderDots();
}
$('#sbTabD').addEventListener('click', () => skTab('doodle'));
$('#sbTabP').addEventListener('click', () => skTab('pets'));
for (const id of ['#sbTabD', '#sbTabP']) $(id).addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); skTab(SK.tab === 'doodle' ? 'pets' : 'doodle', true); } });
function skPoll(on) {
  clearInterval(SK.pollT); SK.pollT = null;
  if (on) SK.pollT = setInterval(async () => {
    if (document.hidden || face !== 'sketch' || SK.tab !== 'doodle' || SK.live) return;
    try { await skFlush(); await loadDoodle(false); } catch (e) {}
  }, 1500);
}

// ----- the doodle page -----
function buildTools() {
  const st = skStore();
  if (!SK.ink) SK.ink = INKS.some((n) => n[0] === st.ink) ? st.ink : FIRST_INK[me()] || FIRST_INK.a;
  if (!SK.nib) SK.nib = NIBS.some((n) => n[0] === st.nib) ? st.nib : 6;
  $('#sbInks').innerHTML = INKS.map(([c, n]) => `<button role="radio" aria-checked="${c === SK.ink}" tabindex="${c === SK.ink ? 0 : -1}" data-ink="${c}" aria-label="${n}" style="--c:${c}"><i></i></button>`).join('');
  $('#sbNibs').innerHTML = NIBS.map(([w, n, d]) => `<button role="radio" aria-checked="${w === SK.nib}" tabindex="${w === SK.nib ? 0 : -1}" data-nib="${w}" aria-label="${n}"${d ? '' : ' class="wash"'}><i${d ? ` style="width:${d}px;height:${d}px"` : ''}></i></button>`).join('');
}
function radioKeys(box, attr, set) {
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; set(b.dataset[attr]); const c = box.querySelector('[aria-checked="true"]'); if (c) c.focus(); });
  box.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault();
    const bs = [...box.querySelectorAll('button')], i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    set(bs[(i + d + bs.length) % bs.length].dataset[attr]); box.querySelector('[aria-checked="true"]').focus();
  });
}
const setInk = (c) => { SK.ink = c; skSave({ ink: c }); buildTools(); };
radioKeys($('#sbInks'), 'ink', setInk);
{ // the ink ribbon: tap a colour, or slide along it; its name floats above the finger
  const box = $('#sbInks'); let on = false;
  const pick = (e) => {
    const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(INKS.length - 1, Math.floor((e.clientX - r.left) / r.width * INKS.length)));
    box.dataset.name = INKS[i][1]; box.style.setProperty('--x', Math.max(44, Math.min(r.width - 44, (i + .5) * r.width / INKS.length)) + 'px');
    if (INKS[i][0] !== SK.ink) setInk(INKS[i][0]);
  };
  box.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button) return; on = true; try { box.setPointerCapture(e.pointerId); } catch (x) {} box.classList.add('sliding'); pick(e); });
  box.addEventListener('pointermove', (e) => { if (on && e.isPrimary) pick(e); });
  const end = () => { on = false; box.classList.remove('sliding'); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, end);
}
radioKeys($('#sbNibs'), 'nib', (w) => { SK.nib = +w; skSave({ nib: +w }); buildTools(); });

let skDpr = 1;
function sizeCanvas() {
  const r = $('#sbPaper').getBoundingClientRect(); if (!r.width) return;
  skDpr = Math.min(3, window.devicePixelRatio || 1);
  let changed = false;
  for (const c of [$('#sbCanvas'), $('#sbLive')]) {
    const w = Math.round(r.width * skDpr), h = Math.round(r.height * skDpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; changed = true; }
    c.getContext('2d').setTransform(w / PW, 0, 0, h / PH, 0, 0);
  }
  if (changed) redraw();
}
addEventListener('resize', () => { if (face === 'sketch' && SK.tab === 'doodle') sizeCanvas(); });
const parsePts = (s) => s.split(' ').map((q) => q.split(',').map(Number));
function pathD(p) {
  if (!p.length) return '';
  let d = `M${p[0][0]} ${p[0][1]}`;
  if (p.length === 1 || (p.length === 2 && p[0][0] === p[1][0] && p[0][1] === p[1][1])) return d + 'l0.5 0';
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`;
  const L = p[p.length - 1]; return d + `L${L[0]} ${L[1]}`;
}
function drawStroke(ctx, st, upto) {
  const p = st.p || (st.p = parsePts(st.pts)), q = upto ? p.slice(0, upto) : p;
  if (!q.length || !hexOk(st.color)) return;
  ctx.save(); ctx.strokeStyle = st.color; ctx.lineWidth = st.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (st.w >= 30) { ctx.globalAlpha = 0.3; ctx.globalCompositeOperation = 'multiply'; }
  ctx.stroke(new Path2D(pathD(q))); ctx.restore();
}
function clearCtx(c) { const x = c.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.restore(); return x; }
function redraw() {
  const ctx = clearCtx($('#sbCanvas'));
  for (const st of SK.strokes) if (!st.wait) drawStroke(ctx, st);
  renderDoodleInfo();
}
function renderDoodleInfo() {
  const mineN = SK.strokes.filter((s) => s.who === me()).length, theirN = SK.strokes.length - mineN;
  const kept = SK.pages.filter((p) => p.turned && p.count).length;
  $('#sbPageNo').textContent = SK.page ? `Page ${SK.page}` + (kept ? ` · ${kept} kept` : '') : 'One page, two pens';
  $('#sbTurn').disabled = !SK.strokes.length; $('#sbUndo').disabled = !mineN; renderStickers(); renderPrompt();
  $('#sbCanvas').setAttribute('aria-label', `The shared doodle page, page ${SK.page || 1}: ${mineN} line${mineN === 1 ? '' : 's'} by you, ${theirN} by ${nm(them())}.`);
  let lastT = 0; for (const s of SK.strokes) if (s.who === them()) lastT = Math.max(lastT, s.at || 0);
  const w = $('#sbWho'), name = escH(nm(them()));
  const html = !SK.loaded ? 'Opening the sketchbook…'
    : lastT && Date.now() - SK.skew - lastT < 20000 ? `<b>${name} drew here a moment ago.</b>`
    : lastT ? `${name} last drew here ${skAgo(lastT)}. Add to it, anywhere.`
    : !SK.strokes.length ? `A blank page. Draw anywhere; ${name} sees each line as soon as they open this page.`
    : `${name} hasn't drawn on this page yet. Your lines are here for them when they open it.`;
  if (w.innerHTML !== html) w.innerHTML = html;
  if (face === 'sketch' && SK.tab === 'doodle' && lastT > (skStore().seenD || 0)) { skSave({ seenD: lastT }); renderDots(); }
}
async function doodleGet(page, since) {
  const r = await fetch('/api/couple', { headers: { 'x-couple': couple.code, 'x-part': 'doodle', ...(page ? { 'x-page': String(page) } : {}), ...(since ? { 'x-since': String(since) } : {}) } });
  if (!r.ok) { const e = new Error('doodle ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
async function loadDoodle(full) {
  if (SK.inflight && !full) return;
  SK.inflight = true;
  try { const j = await doodleGet(full ? 0 : SK.page, full ? 0 : Math.max(1, SK.since - 5000)); takeDoodle(j); }
  finally { SK.inflight = false; }
}
function takeDoodle(j) {
  if (SK.loaded && j.page < SK.page) return; // an answer that left before the page turned
  SK.skew = Date.now() - j.now; SK.pages = Array.isArray(j.pages) ? j.pages : [];
  if (SK.loaded && j.page !== SK.page) {
    // the page was turned (here or on the other phone): the old one leaves with a flip
    leafFx(); const by = (SK.pages.find((p) => p.page === SK.page) || {}).by;
    if (by === them()) toast(`${nm(them())} turned the page. Page ${SK.page} is in your keepsake.`);
    SK.page = j.page; SK.strokes = []; SK.ids = new Set(); SK.queue = [];
    if (j.shown !== j.page) { SK.since = 0; loadDoodle(true).catch(() => {}); redraw(); return; }
  }
  const seenD = skStore().seenD || 0, fresh = [];
  if (j.full) {
    const keep = SK.strokes.filter((s) => s.pending && s.page === j.page);
    SK.strokes = []; SK.ids = new Set();
    for (const s of j.strokes) if (!s.gone && !SK.undone.has(s.id)) { SK.strokes.push(s); SK.ids.add(s.id); if (s.who === them() && s.at > seenD && !calm.matches) { s.wait = true; fresh.push(s); } }
    for (const s of keep) if (!SK.ids.has(s.id)) { SK.strokes.push(s); SK.ids.add(s.id); }
    SK.page = j.page; SK.since = j.now; SK.loaded = true;
    if (fresh.length > 40) for (const s of fresh.splice(0, fresh.length - 40)) s.wait = false;
    redraw(); for (const s of fresh) SK.queue.push(s); animate();
    return;
  }
  let again = false;
  for (const s of j.strokes) {
    if (s.gone) { if (SK.ids.has(s.id)) { SK.strokes = SK.strokes.filter((x) => x.id !== s.id); SK.ids.delete(s.id); SK.queue = SK.queue.filter((x) => x.id !== s.id); again = true; } continue; }
    if (SK.ids.has(s.id)) { const x = SK.strokes.find((y) => y.id === s.id); if (x && x.pending) { x.pending = false; x.at = s.at; } continue; }
    if (SK.undone.has(s.id)) continue;
    SK.strokes.push(s); SK.ids.add(s.id);
    if (s.who === them() && !calm.matches && !document.hidden) { s.wait = true; SK.queue.push(s); } else drawStroke($('#sbCanvas').getContext('2d'), s);
  }
  SK.page = j.page; SK.since = j.now; SK.loaded = true;
  if (again) redraw(); else renderDoodleInfo();
  animate();
}
// their new lines draw themselves in, at about the speed they were drawn (quicker when many are waiting)
async function animate() {
  if (SK.animating) return; SK.animating = true;
  const live = $('#sbLive');
  try {
    while (SK.queue.length) {
      const s = SK.queue.shift(); if (!SK.ids.has(s.id)) continue;
      const p = s.p || (s.p = parsePts(s.pts)), ms = Math.max(160, Math.min(SK.queue.length > 6 ? 300 : 1200, s.dur || 500)), t0 = performance.now();
      await new Promise((res) => {
        // frames pause in a hidden tab, so a timer makes sure every line lands on the page anyway
        let over = false; const done = () => { if (!over) { over = true; clearTimeout(safety); res(); } }, safety = setTimeout(done, ms + 400);
        const step = () => {
          if (over) return; if (SK.live || !SK.ids.has(s.id)) return done();
          const k = Math.min(1, (performance.now() - t0) / ms), n = Math.max(1, Math.ceil(p.length * k));
          drawStroke(clearCtx(live), s, n);
          if (k < 1 && !document.hidden) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
      clearCtx(live); s.wait = false; if (SK.ids.has(s.id)) drawStroke($('#sbCanvas').getContext('2d'), s);
    }
  } finally { SK.animating = false; for (const s of SK.strokes) if (s.wait) { s.wait = false; redraw(); break; } }
}
function leafFx() {
  if (face !== 'sketch') return; skSound('rustle'); if (calm.matches) return;
  try { const url = $('#sbCanvas').toDataURL('image/png'); const d = document.createElement('div'); d.className = 'sbleaf'; d.style.backgroundImage = `url(${url})`; $('#sbPaper').append(d); setTimeout(() => d.remove(), 800); } catch (e) {}
}
// drawing: the top canvas takes the finger, and the line moves to the page when it lifts
{
  const live = $('#sbLive'); let pid = null;
  const at = (e) => { const r = live.getBoundingClientRect(); return [Math.max(0, Math.min(PW, Math.round((e.clientX - r.left) / r.width * PW))), Math.max(0, Math.min(PH, Math.round((e.clientY - r.top) / r.height * PH)))]; };
  const begin = (pt) => { SK.live = { who: me(), color: SK.ink, w: SK.nib, p: [pt], t0: performance.now() }; };
  const finish = () => {
    const L = SK.live; SK.live = null; clearCtx(live); if (!L) return;
    if (L.p.length === 1) L.p.push(L.p[0].slice());
    const s = { id: Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4), who: me(), color: L.color, w: L.w, p: L.p, pts: L.p.map((q) => q.join(',')).join(' '), dur: Math.round(performance.now() - L.t0), page: SK.page || 1, at: Date.now() - SK.skew, pending: true };
    SK.strokes.push(s); SK.ids.add(s.id); drawStroke($('#sbCanvas').getContext('2d'), s);
    SK.pend.push(s); skSave({ pend: SK.pend.map(({ p, ...x }) => x) }); renderDoodleInfo(); skFlush(); animate();
  };
  live.addEventListener('pointerdown', (e) => {
    if (pid !== null || !SK.loaded || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); pid = e.pointerId; try { live.setPointerCapture(pid); } catch (er) {}
    clearCtx(live); begin(at(e)); drawStroke(clearCtx(live), SK.live);
  });
  live.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !SK.live) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) {
      const q = at(ev), l = SK.live.p[SK.live.p.length - 1];
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 3) continue;
      SK.live.p.push(q);
      if (SK.live.p.length >= 800) { const c = SK.live.color, w = SK.live.w; finish(); begin(q); SK.live.color = c; SK.live.w = w; }
    }
    drawStroke(clearCtx(live), SK.live);
  });
  const end = (e) => { if (e.pointerId !== pid) return; pid = null; finish(); };
  live.addEventListener('pointerup', end); live.addEventListener('pointercancel', end);
}
async function skFlush() {
  if (SK.sending || !SK.pend.length || !couple || couple.local) return; SK.sending = true;
  try {
    while (SK.pend.length) {
      const s = SK.pend[0];
      if (s.undo) { SK.pend.shift(); api('POST', { action: 'unstroke', who: s.who, page: s.page, id: s.id }).catch(() => {}); continue; } // undone before it could leave
      SK.flying = s;
      try {
        await api('POST', { action: 'stroke', who: s.who, page: s.page, id: s.id, color: s.color, w: s.w, pts: s.pts, dur: s.dur }); s.pending = false;
        // undone while it was on its way: take it back now that it has landed
        if (s.undo) api('POST', { action: 'unstroke', who: s.who, page: s.page, id: s.id }).catch(() => {});
      } catch (e) {
        if (e.status === 409) { if (!s.undo) toast(e.page === 'full' ? 'This page is full. Turn the page for a fresh one.' : 'That line couldn\'t be added.'); SK.strokes = SK.strokes.filter((x) => x.id !== s.id); SK.ids.delete(s.id); redraw(); }
        else if (e.status !== 400) break; // offline or the server is busy: keep it and try again
      }
      const i = SK.pend.indexOf(s); if (i >= 0) SK.pend.splice(i, 1);
      skSave({ pend: SK.pend.map(({ p, ...x }) => x) });
    }
  } finally { SK.sending = false; SK.flying = null; }
}
$('#sbUndo').addEventListener('click', () => {
  const mineS = SK.strokes.filter((s) => s.who === me()), s = mineS[mineS.length - 1]; if (!s) return;
  SK.strokes = SK.strokes.filter((x) => x !== s); SK.ids.delete(s.id); SK.undone.add(s.id); SK.queue = SK.queue.filter((x) => x !== s); redraw();
  if (s === SK.flying) { s.undo = true; return; } // still on its way: skFlush takes it back when it lands
  const pi = SK.pend.indexOf(s);
  if (pi >= 0) { SK.pend.splice(pi, 1); skSave({ pend: SK.pend.map(({ p, ...x }) => x) }); return; }
  api('POST', { action: 'unstroke', who: me(), page: s.page || SK.page, id: s.id }).catch(() => { SK.undone.delete(s.id); SK.strokes.push(s); SK.ids.add(s.id); redraw(); toast('Couldn\'t take that line back. Check the connection.'); });
});
$('#sbTurn').addEventListener('click', async () => {
  if (!SK.strokes.length) return;
  if (!confirm(`Turn the page? Page ${SK.page} goes into your keepsake, and you and ${nm(them())} start a fresh one.`)) return;
  await skFlush();
  try { await api('POST', { action: 'turn', who: me(), page: SK.page }); await loadDoodle(false); toast(`A fresh page. Page ${SK.page - 1} is in your keepsake.`); }
  catch (e) { toast('Couldn\'t turn the page. Check the connection and try again.'); }
});

// ----- the pet love book -----
const PAW = '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="26" rx="8" ry="6.5"/><ellipse cx="10.5" cy="17" rx="3.2" ry="4.2"/><ellipse cx="16.5" cy="11" rx="3.2" ry="4.4"/><ellipse cx="23.5" cy="11" rx="3.2" ry="4.4"/><ellipse cx="29.5" cy="17" rx="3.2" ry="4.2"/></svg>';
const ORN = [
  '<path d="M20 30c-7-5-11-8.5-11-13 0-3 2.3-5.5 5.2-5.5 2.4 0 4.2 1.4 5.8 3.6 1.6-2.2 3.4-3.6 5.8-3.6 2.9 0 5.2 2.5 5.2 5.5 0 4.5-4 8-11 13z"/>',
  PAW.replace(/^<svg[^>]*>|<\/svg>$/g, ''),
  '<path d="M20 6l3.6 8.6 9.2.8-7 6 2.2 9-8-4.8-8 4.8 2.2-9-7-6 9.2-.8z"/>',
  '<path d="M9 16a4 4 0 1 1 5-5l12 12a4 4 0 1 1-5 5zM14 11l12 12"/>',
  '<path d="M6 20c5-7 14-9 22-3l5-5v16l-5-5c-8 6-17 4-22-3z"/><circle cx="12" cy="19" r="1"/>',
  '<circle cx="20" cy="20" r="3.5"/><path d="M20 16.5c-2-6 2-9 0-11M20 23.5c2 6-2 9 0 11M16.5 20c-6 2-9-2-11 0M23.5 20c6-2 9 2 11 0M17.5 17.5c-4-4-1-8-4-9M22.5 22.5c4 4 1 8 4 9"/>',
];
const dayHash = (k) => { let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function polHTML(day, w, opts = {}) {
  const p = petOf(day, w), h = dayHash(day + w), r = ((h % 7) - 3) * 0.9 + (w === me() ? -0.8 : 0.8), tr = (h % 9) - 4, tc = TAPES[h % TAPES.length];
  const who = w === me() ? 'Yours' : nm(them());
  const style = `style="--r:${r.toFixed(1)}deg;--tr:${tr}deg;--tc:${tc}"`;
  if (!p) {
    if (opts.add) return `<figure class="pol empty${SK.upl ? ' wait' : ''}" ${style}><i class="tape"></i><button class="ph" id="sbAdd">${PAW}<span>${SK.upl ? 'Developing…' : 'Add today\'s photo'}</span></button><figcaption><span class="pw">${escH(who)}</span></figcaption></figure>`;
    const pawBtn = day === tkey ? (skStore().paw === tkey ? `<p class="sbpawsent">Paw sent</p>` : `<button class="sbpaw" id="sbPaw">Send ${escH(nm(them()))} a paw</button>`) : '';
    return `<figure class="pol empty" ${style}><i class="tape"></i><div class="ph">${PAW}<span>${escH(nm(them()))}'s photo will be tucked in here</span></div><figcaption><span class="pw">${escH(who)}</span></figcaption>${pawBtn}</figure>`;
  }
  const k = `${day}|${w}|${p.at}`, dev = SK.dev.has(k) ? ' dev' : '', label = `Open ${w === me() ? 'your' : escH(nm(them())) + "'s"} photo larger`;
  const t = `pet:${day}:${w}`, theirR = w === me() ? reactOf(t, them()) : reactOf(t, me());
  const stick = theirR ? `<span class="sbon">${badge(theirR, w !== me())}</span>` : '';
  const row = w === me() ? '' : reactRow(t, `React to ${nm(them())}'s photo`);
  return `<figure class="pol${dev}${SK.upl && w === me() ? ' wait' : ''}" ${style} data-k="${escH(k)}"><i class="tape"></i><button class="ph" data-day="${day}" data-who="${w}" aria-label="${label}"><img alt="" data-src="${escH(k)}"></button>${stick}<figcaption>${escH(p.caption)}<span class="pw">${escH(who)}</span></figcaption>${row}</figure>`;
}
function renderPets() {
  if (!couple || couple.local) return;
  const mineP = petOf(tkey, me()), theirP = petOf(tkey, them()), st = skStore(), seenP = st.seenP || [];
  if (theirP && !seenP.includes(tkey + '|' + theirP.at)) { SK.dev.add(`${tkey}|${them()}|${theirP.at}`); skSave({ seenP: [...seenP.slice(-60), tkey + '|' + theirP.at] }); skSound('shutter'); }
  if ((touches[them()] || 0) > (st.seenPaw || 0)) skSave({ seenPaw: touches[them()] || 0 });
  $('#sbStreak').innerHTML = streakHTML();
  const both = mineP && theirP;
  $('#sbToday').innerHTML = polHTML(tkey, me(), { add: true }) + polHTML(tkey, them()) + (both ? '<p class="sbboth">Both of today\'s pets are in the book ♡</p>' : '');
  $('#sbCapRow').hidden = !mineP;
  if (mineP && document.activeElement !== $('#sbCap')) $('#sbCap').value = mineP.caption;
  const days = [...new Set(petList.filter((p) => p.day < tkey).map((p) => p.day))].sort().reverse();
  $('#sbBook').innerHTML = days.length ? days.map((d) => {
    const n = dayNo(d), h = dayHash(d), lbl = (n >= 1 && n <= 99 ? `Day ${n} · ` : '') + parse(d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    return `<section class="sbpage" aria-label="${escH(lbl)}"><p class="sbday">${escH(lbl)}</p><svg class="sborn" viewBox="0 0 40 40" style="--r:${(h % 21) - 10}deg" aria-hidden="true">${ORN[h % ORN.length]}</svg>${[me(), them()].filter((w) => petOf(d, w)).map((w) => polHTML(d, w)).join('')}</section>`;
  }).join('') : '<p class="sbempty">Each day\'s photos settle here as a page of their own, newest first.</p>';
  if (both && !(st.both || []).includes(tkey)) { skSave({ both: [...(st.both || []).slice(-30), tkey] }); setTimeout(() => { pawBurst($('#sbToday')); skSound('chime'); }, 500); }
  checkMilestone();
  fillImgs(document.querySelectorAll('#face-sketch img[data-src]'));
  renderDots();
}
function forgetPet(day, w, at) {
  for (const z of ['t', 'f']) { const k = `/__pet/${z}/${day}/${w}/${at}`; SK.thumbs.delete(k); try { caches.open('od-pets').then((c) => c.delete(k)).catch(() => {}); } catch (e) {} }
}
async function petSrcs(list, full) {
  const out = new Map(), need = [], ck = (p) => `/__pet/${full ? 'f' : 't'}/${p.day}/${p.who}/${p.at}`;
  let cache = null; try { cache = 'caches' in window ? await caches.open('od-pets') : null; } catch (e) {}
  for (const p of list) {
    const k = ck(p); if (SK.thumbs.has(k)) { out.set(k, SK.thumbs.get(k)); continue; }
    if (cache) { try { const m = await cache.match(k); if (m) { const t = await m.text(); SK.thumbs.set(k, t); out.set(k, t); continue; } } catch (e) {} }
    need.push(p);
  }
  const days = [...new Set(need.map((p) => p.day))], per = full ? 1 : 12;
  for (let i = 0; i < days.length; i += per) {
    const r = await fetch('/api/couple', { headers: { 'x-couple': couple.code, 'x-part': 'pets', 'x-days': days.slice(i, i + per).join(','), ...(full ? { 'x-size': 'full' } : {}) } });
    if (!r.ok) break;
    for (const q of (await r.json()).pets || []) {
      if (!/^data:image\/(jpeg|webp|png);base64,/.test(q.src || '')) continue;
      const k = ck(q); SK.thumbs.set(k, q.src); out.set(k, q.src);
      if (cache) cache.put(k, new Response(q.src)).catch(() => {});
    }
  }
  return out;
}
async function fillImgs(imgs) {
  const list = [...imgs].map((im) => { const [day, who, at] = im.dataset.src.split('|'); return { im, day, who, at: +at }; });
  if (!list.length) return;
  const got = await petSrcs(list, false);
  for (const x of list) { const s = got.get(`/__pet/t/${x.day}/${x.who}/${x.at}`); if (s) x.im.src = s; }
}
function pawBurst(el) {
  buzz([14, 50, 22]); if (calm.matches || !el) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('div'); s.className = 'paw';
    s.innerHTML = i % 3 ? PAW.replace('<svg ', `<svg fill="${i % 2 ? '#C0566B' : '#C99B4A'}" `) : `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#C0566B" d="M12 21c-6-4.6-9-7.7-9-11.2C3 7 5.1 5 7.6 5c1.8 0 3.3 1 4.4 2.6C13.1 6 14.6 5 16.4 5 18.9 5 21 7 21 9.8c0 3.5-3 6.6-9 11.2z"/></svg>`;
    const a = (i / 12) * Math.PI * 2, d = 90 + Math.random() * 50;
    s.style.left = (cx - 12) + 'px'; s.style.top = (cy - 12) + 'px';
    s.style.setProperty('--x', Math.cos(a) * d + 'px'); s.style.setProperty('--y', (Math.sin(a) * d - 40) + 'px'); s.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg');
    document.body.append(s); setTimeout(() => s.remove(), 1400);
  }
}
async function loadPic(file) {
  const url = URL.createObjectURL(file);
  try { return await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('unreadable')); im.src = url; }); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
}
function shrink(img, max, q) {
  const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#fffdf8'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h); // a see-through PNG lands on paper, not black
  return { src: c.toDataURL('image/jpeg', q), w, h };
}
$('#sbToday').addEventListener('click', (e) => {
  if (e.target.closest('#sbPaw')) { sendPaw(); return; }
  if (e.target.closest('#sbAdd')) { if (!SK.upl) $('#sbFile').click(); return; }
  const b = e.target.closest('button.ph[data-day]'); if (b) openLight(b.dataset.day, b.dataset.who, b);
});
$('#sbBook').addEventListener('click', (e) => { const b = e.target.closest('button.ph[data-day]'); if (b) openLight(b.dataset.day, b.dataset.who, b); });
$('#sbChange').addEventListener('click', () => { if (!SK.upl) $('#sbFile').click(); });
$('#sbRemove').addEventListener('click', async () => {
  if (!confirm('Take today\'s photo out of the book?')) return;
  try {
    const old = petOf(tkey, me());
    await api('POST', { action: 'unpet', who: me(), day: tkey }); petList = petList.filter((p) => !(p.day === tkey && p.who === me())); renderPets();
    if (old) forgetPet(tkey, me(), old.at);
  }
  catch (e) { toast('Couldn\'t take it out. Check the connection and try again.'); }
});
$('#sbFile').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || SK.upl) return;
  SK.upl = true; renderPets();
  try {
    const img = await loadPic(f);
    let big = shrink(img, 1280, 0.82); if (big.src.length > 1400000) big = shrink(img, 1024, 0.68);
    const th = shrink(img, 480, 0.74), old = petOf(tkey, me()), caption = old ? old.caption : '';
    const j = await api('POST', { action: 'pet', who: me(), day: tkey, img: big.src, thumb: th.src, w: big.w, h: big.h, caption });
    if (old) forgetPet(tkey, me(), old.at);
    petList = petList.filter((p) => !(p.day === tkey && p.who === me())).concat([{ day: tkey, who: me(), caption, at: j.at, w: big.w, h: big.h }]);
    SK.thumbs.set(`/__pet/t/${tkey}/${me()}/${j.at}`, th.src); SK.dev.add(`${tkey}|${me()}|${j.at}`); skSound('shutter');
    buzz(16);
  } catch (err) {
    toast(err && err.status === 400 ? 'That picture couldn\'t be used. Try another one.' : err && err.status ? 'Couldn\'t save the photo. Try again in a moment.' : 'That picture couldn\'t be read, or the connection dropped. Try again.');
  } finally { SK.upl = false; renderPets(); }
  if (petOf(tkey, me()) && !$('#sbCap').value) setTimeout(() => $('#sbCap').focus({ preventScroll: true }), 300);
});
async function saveCaption() {
  const p = petOf(tkey, me()), v = $('#sbCap').value.trim().slice(0, 140); if (!p || v === p.caption) return;
  try { await api('POST', { action: 'pet', who: me(), day: tkey, caption: v }); p.caption = v; if (document.activeElement !== $('#sbCap')) renderPets(); }
  catch (e) { toast('Couldn\'t save the caption. Check the connection.'); }
}
$('#sbCap').addEventListener('change', saveCaption);
// saved as you type too, so leaving the app mid-word keeps it
{ let capT = null; $('#sbCap').addEventListener('input', () => { clearTimeout(capT); capT = setTimeout(saveCaption, 1200); }); document.addEventListener('visibilitychange', () => { if (document.hidden && document.activeElement === $('#sbCap')) saveCaption(); }); }
$('#sbCap').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#sbCap').blur(); } });
let lightFrom = null;
async function openLight(day, w, from) {
  const p = petOf(day, w); if (!p) return; lightFrom = from;
  const im = $('#sbLightImg'), t = `/__pet/t/${day}/${w}/${p.at}`;
  im.src = SK.thumbs.get(t) || ''; im.alt = `${w === me() ? 'Your' : nm(them()) + "'s"} pet, ${parse(day).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`;
  $('#sbLightCap').textContent = p.caption || (w === me() ? 'Yours' : nm(them()));
  $('#sbLight').hidden = false; $('#sbLightClose').focus();
  try { const got = await petSrcs([{ day, who: w, at: p.at }], true), s = got.get(`/__pet/f/${day}/${w}/${p.at}`); if (s && !$('#sbLight').hidden) im.src = s; } catch (e) {}
}
function closeLight() { $('#sbLight').hidden = true; if (lightFrom && lightFrom.isConnected) lightFrom.focus(); }
$('#sbLightClose').addEventListener('click', closeLight);
$('#sbLight').addEventListener('click', (e) => { if (e.target === $('#sbLight')) closeLight(); });
$('#sbLight').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLight(); if (e.key === 'Tab') { e.preventDefault(); $('#sbLightClose').focus(); } });

// ----- reactions, the paw nudge, the pet-day streak, the doodle prompt and soft sounds -----
const REACT = { heart: ['Love it', 'loved', '<path d="M12 21c-6-4.6-9-7.7-9-11.2C3 7 5.1 5 7.6 5c1.8 0 3.3 1 4.4 2.6C13.1 6 14.6 5 16.4 5 18.9 5 21 7 21 9.8c0 3.5-3 6.6-9 11.2z"/>'], paw: ['Send a paw', 'sent a paw for', '<ellipse cx="12" cy="15.6" rx="4.8" ry="3.9"/><ellipse cx="6.3" cy="10.2" rx="1.9" ry="2.5"/><ellipse cx="9.9" cy="6.6" rx="1.9" ry="2.6"/><ellipse cx="14.1" cy="6.6" rx="1.9" ry="2.6"/><ellipse cx="17.7" cy="10.2" rx="1.9" ry="2.5"/>'], spark: ['Light up', 'lit up at', '<path d="M12 2.5l2.1 7.4 7.4 2.1-7.4 2.1L12 21.5l-2.1-7.4L2.5 12l7.4-2.1z"/>'] };
const rIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${REACT[k][2]}</svg>`;
let reacts = [];
const reactOf = (target, w) => reacts.find((r) => r.target === target && r.who === w) || null;
function skReacts(state) {
  reacts = Array.isArray(state.reacts) ? state.reacts.filter((r) => r && /^(pet:\d{4}-\d\d-\d\d:[ab]|page:\d{1,5})$/.test(r.target) && (r.who === 'a' || r.who === 'b') && REACT[r.kind]).map((r) => ({ target: r.target, who: r.who, kind: r.kind, at: Number(r.at) || 0 })) : [];
  // what the other one left on your photos and pages, told once
  const st = skStore(), seen = st.seenR || [], fresh = reacts.filter((r) => r.who === them() && !seen.includes(`${r.target}|${r.kind}|${r.at}`) && (r.target.startsWith('page:') || r.target.endsWith(':' + me())));
  if (!fresh.length) { if (!st.seenR && couple) skSave({ seenR: [] }); return; }
  skSave({ seenR: [...seen, ...fresh.map((r) => `${r.target}|${r.kind}|${r.at}`)].slice(-200) });
  if (!st.seenR) return; // the first look on this phone: no burst of old news
  const r = fresh[fresh.length - 1], what = r.target.startsWith('page:') ? `doodle page ${r.target.slice(5)}` : r.target.slice(4, 14) === tkey ? "today's pet photo" : 'your pet photo from ' + parse(r.target.slice(4, 14)).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  setTimeout(() => { toast(`${nm(them())} ${REACT[r.kind][1]} ${what}.`); skSound('pop'); }, 500);
  if (typeof face !== 'undefined' && face === 'sketch') { if (SK.tab === 'pets') renderPets(); else renderStickers(); }
}
async function react(target, kind) {
  const mineR = reactOf(target, me()), next = mineR && mineR.kind === kind ? '' : kind;
  reacts = reacts.filter((r) => !(r.target === target && r.who === me())); if (next) reacts.push({ target, who: me(), kind: next, at: Date.now() });
  if (next) { skSound('pop'); buzz(12); }
  if (SK.tab === 'pets') renderPets(); else renderStickers();
  try { await api('POST', { action: 'react', who: me(), target, kind: next }); }
  catch (e) { toast('That didn\'t reach them. Check the connection and try again.'); }
}
// a sticker badge for a reaction, and the row of three to leave one
const badge = (r, mineSide) => `<span class="sbbadge k-${r.kind}" title="${escH(mineSide ? 'From you' : 'From ' + nm(them()))}">${rIcon(r.kind)}<span class="vh">${escH(mineSide ? 'You' : nm(them()))} ${REACT[r.kind][1]} this</span></span>`;
function reactRow(target, label) {
  const mineR = reactOf(target, me());
  return `<div class="sbreact" role="group" aria-label="${escH(label)}">${Object.keys(REACT).map((k) => `<button data-react="${escH(target)}" data-kind="${k}" aria-pressed="${!!mineR && mineR.kind === k}" aria-label="${REACT[k][0]}" class="k-${k}">${rIcon(k)}</button>`).join('')}</div>`;
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-react]'); if (b && b.closest('#face-sketch')) react(b.dataset.react, b.dataset.kind); });
// on the doodle page: a heart for the page, and the stickers you both left on it
function renderStickers() {
  const t = 'page:' + (SK.page || 1), mineR = reactOf(t, me()), theirR = reactOf(t, them());
  const b = $('#sbLove'); b.setAttribute('aria-pressed', mineR ? 'true' : 'false'); b.setAttribute('aria-label', mineR ? 'You love this page' : 'Love this page');
  b.disabled = !SK.strokes.length;
  $('#sbStick').innerHTML = (theirR ? `<span class="sbst">${badge(theirR, false)}<i>${escH(nm(them()))}</i></span>` : '') + (mineR ? `<span class="sbst">${badge(mineR, true)}<i>You</i></span>` : '');
}
$('#sbLove').addEventListener('click', () => { if (SK.strokes.length) react('page:' + (SK.page || 1), 'heart'); });

// the doodle prompt of the day: an invitation, never a rule
const PROMPTS = ['the view from where you are sitting', 'what you had for breakfast', 'your pet asleep', 'a place you want to take each other', 'the weather inside you today', 'something small you noticed today', 'the first home you remember', 'a constellation of your own', 'your favourite thing about the other', 'a tiny creature from the woods', 'today as a map', 'a door to somewhere new', 'the moon in tonight\'s shape', 'a fern, leaf by leaf', 'your hands', 'a meal you want to cook together', 'a pet in a hat', 'what tomorrow might hold', 'a wave', 'something that made you laugh', 'the sound of rain', 'a house plant with a personality', 'your coffee or tea cup', 'a dream you had', 'a road trip', 'a flower that does not exist', 'a cloud that looks like something', 'the shoes by your door', 'a song, as shapes', 'your pet as a superhero', 'a secret garden', 'a lighthouse', 'something you are grateful for', 'a fox at dusk', 'a picnic', 'two mugs side by side', 'the stars over the sea', 'your favourite tree', 'a creature that lives under the bed', 'a letter in a bottle', 'a cosy corner', 'the best day you have had together', 'a little boat', 'your pet\'s view of the world', 'a mountain you would climb', 'what home feels like', 'a forest spirit', 'a gift you would give', 'a bird on a wire'];
const todaysPrompt = () => PROMPTS[((Math.max(1, dayNo(tkey)) - 1) % PROMPTS.length + PROMPTS.length) % PROMPTS.length];
function renderPrompt() { $('#sbPrompt').textContent = `Today: draw ${todaysPrompt()}, or anything at all.`; $('#sbPrompt').classList.toggle('faint', SK.strokes.length > 0); }

// the pet-day streak: days in a row with both of your pets in the book
const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 99];
function petStreak() {
  const both = (k) => !!(petOf(k, 'a') && petOf(k, 'b')), d = new Date(today);
  if (!both(key(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (both(key(d))) { n++; d.setDate(d.getDate() - 1); }
  return { n, today: both(tkey) };
}
function streakHTML() {
  const { n, today: done } = petStreak(), cells = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); const k = key(d), c = (petOf(k, 'a') ? 1 : 0) + (petOf(k, 'b') ? 1 : 0); cells.push(`<i class="s${c}${k === tkey ? ' now' : ''}" title="${escH(d.toLocaleDateString(undefined, { weekday: 'long' }))}">${PAW}</i>`); }
  const line = n >= 2 ? `<b>${n} days in a row</b> with both pets in the book${done ? '' : '. Today\'s would make ' + (n + 1)}.` : n === 1 ? (done ? 'Both pets are in today. Tomorrow starts a streak.' : 'Both pets were in yesterday. Today\'s would make two in a row.') : 'Each day both pets are in, a paw fills in here.';
  return `<div class="sbstreak"><div class="sbpaws" aria-hidden="true">${cells.join('')}</div><p>${line}</p></div>`;
}
function checkMilestone() {
  const { n } = petStreak(), st = skStore(), got = st.miles || [];
  const m = MILESTONES.filter((x) => x <= n && !got.includes(x)).pop(); if (!m) return;
  skSave({ miles: [...got, ...MILESTONES.filter((x) => x <= n)] });
  if (!st.miles && n > 3) return; // a phone joining late doesn't replay old milestones
  setTimeout(() => { toast(m === 99 ? 'Ninety-nine days of both your pets. The whole book.' : `${m} days in a row of both your pets. A paw for every one.`); pawBurst($('#sbToday')); skSound('chime'); }, 900);
}

// the paw nudge: sent from the other's empty polaroid, once a day
async function sendPaw() {
  if (skStore().paw === tkey) return;
  try { await api('POST', { action: 'touch', who: me(), kind: 'paw' }); skSave({ paw: tkey }); skSound('pop'); buzz(14); toast(`A paw is on its way to ${nm(them())}.`); renderPets(); }
  catch (e) { toast('That didn\'t send. Try again in a moment.'); }
}

// soft sounds, made on the spot (no files); the sound switch is shared with Play, and iPhone's silent switch mutes them
function skSound(kind) {
  if (cribStore().mute) return;
  try {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; actx = new AC(); }
    if (navigator.audioSession) { try { navigator.audioSession.type = 'ambient'; } catch (e) {} }
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime, out = actx.createGain(); out.connect(actx.destination);
    const noise = (start, len, f, q, peak) => {
      const n = Math.ceil(actx.sampleRate * len), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain(); src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(peak, start + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      src.connect(bp); bp.connect(g); g.connect(out); src.start(start); src.stop(start + len + 0.02);
    };
    const tone = (start, f0, f1, len, peak, type = 'sine') => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, start); o.frequency.exponentialRampToValueAtTime(f1, start + len * 0.6);
      g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(peak, start + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      o.connect(g); g.connect(out); o.start(start); o.stop(start + len + 0.02);
    };
    if (kind === 'rustle') { noise(t, 0.28, 2600, 0.7, 0.16); noise(t + 0.12, 0.34, 1500, 0.8, 0.12); }
    else if (kind === 'shutter') { noise(t, 0.05, 3800, 1.2, 0.22); noise(t + 0.07, 0.07, 2400, 1.2, 0.18); }
    else if (kind === 'pop') tone(t, 520, 900, 0.16, 0.16);
    else if (kind === 'chime') [880, 1175, 1480].forEach((f, i) => tone(t + i * 0.1, f, f, 0.8, 0.09));
  } catch (e) {}
}
function renderSbSound() { const m = !!cribStore().mute, b = $('#sbSound'); b.setAttribute('aria-pressed', m ? 'false' : 'true'); b.textContent = m ? 'Sound off' : 'Sound on'; }
$('#sbSound').addEventListener('click', () => { const m = !cribStore().mute; cribSave({ mute: m }); renderSbSound(); const pb = $('#cbSound'); if (pb) { pb.setAttribute('aria-pressed', m ? 'false' : 'true'); pb.textContent = m ? 'Sound off' : 'Sound on'; } if (!m) skSound('pop'); });

// ----- in the keepsake -----
function doodleSVG(strokes) {
  return `<svg viewBox="0 0 ${PW} ${PH}" role="img" aria-label="A doodle page">${strokes.filter((s) => hexOk(s.color)).map((s) => `<path d="${pathD(parsePts(s.pts))}" fill="none" stroke="${s.color}" stroke-width="${+s.w}" stroke-linecap="round" stroke-linejoin="round"${s.w >= 30 ? ' opacity=".3" style="mix-blend-mode:multiply"' : ''}/>`).join('')}</svg>`;
}
async function keepSketch(K, foot) {
  if (!couple || couple.local) return;
  // photos from before day 1 or after day 99 get a sheet of their own
  const outside = [...new Set(petList.map((p) => p.day))].filter((d) => !inJourney(d)).sort();
  if (outside.length) {
    const sec = document.createElement('section'); sec.className = 'ksheet';
    sec.innerHTML = '<h3 class="kh">More from the pet love book</h3>' + outside.map((d) => `<p class="keye">${escH(parse(d).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))}</p><div class="kpets" data-day="${d}"></div>`).join('');
    K.insertBefore(sec, foot);
  }
  // pets into each day of the book
  for (const box of K.querySelectorAll('.kpets[data-day]')) {
    const d = box.dataset.day;
    box.innerHTML = [me(), them()].filter((w) => petOf(d, w)).map((w) => { const p = petOf(d, w); const r = reactOf(`pet:${d}:${w}`, w === me() ? them() : me()), rn = r ? ` · ${w === me() ? nm(them()) : 'you'} ${REACT[r.kind][1].replace(/ (for|at)$/, '')}${r.kind === 'paw' ? '' : ' it'}` : '';
    return `<figure><img alt="${escH(w === me() ? 'Your pet' : nm(them()) + "'s pet")}" data-src="${escH(`${d}|${w}|${p.at}`)}"><figcaption>${escH(p.caption)}<small>${escH((w === me() ? 'Yours' : nm(them())) + rn)}</small></figcaption></figure>`; }).join('');
  }
  const pics = fillImgs(K.querySelectorAll('.kpets img[data-src]')).catch(() => {});
  try {
    const j = await doodleGet(0, 0), pages = (j.pages || []).filter((p) => p.count);
    if (!pages.length) { await pics; return; }
    const sec = document.createElement('section'); sec.className = 'ksheet';
    sec.innerHTML = '<h3 class="kh">Our doodle pages</h3><div class="kdoods"></div>';
    K.insertBefore(sec, foot);
    for (const p of pages) {
      const strokes = p.page === j.page ? j.strokes.filter((s) => !s.gone) : (await doodleGet(p.page, 0)).strokes.filter((s) => !s.gone);
      const f = document.createElement('figure'); f.innerHTML = doodleSVG(strokes) + `<figcaption>Page ${p.page}${p.turned ? ` · turned ${new Date(p.turned).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` : ' · still open'}</figcaption>`;
      sec.querySelector('.kdoods').append(f);
    }
  } catch (e) {}
  await pics;
}

// ---------- the cube ----------
const RING = ['day', 'calendar', 'together', 'play', 'sketch', 'sky'], FACE_NAME = { day: 'The day', calendar: 'Our calendar', together: 'Together', play: 'Play', sketch: 'Sketchbook', sky: 'The sky', charts: 'Our charts', base: 'Keepsake and settings' };
let face = 'day', turning = false;
const faceScroll = {};
function markFace() {
  for (const b of document.querySelectorAll('#facebar button')) b.setAttribute('aria-current', b.dataset.go === face ? 'true' : 'false');
  $('#cubeName').textContent = FACE_NAME[face];
  document.body.classList.toggle('slim', face !== 'day');
  document.body.classList.toggle('nofoot', face !== 'day' && face !== 'base');
  if (face !== 'play') { if (PLAY.pollT) leaveTable(); playPoll(false); }
  if (face !== 'sketch') skPoll(false);
  renderDots();
}
function dir(from, to) {
  if (to === 'charts') return 'D'; if (to === 'base') return 'U';
  if (from === 'charts') return 'U'; if (from === 'base') return 'D';
  const a = RING.indexOf(from), b = RING.indexOf(to), n = RING.length, fwd = (b - a + n) % n;
  return fwd <= n / 2 ? 'L' : 'R';
}
function turn(to) {
  if (!FACE_NAME[to] || to === face || turning) return;
  const from = face, A = $('#face-' + from), B = $('#face-' + to), cube = $('#cube');
  faceScroll[from] = scrollY; face = to; markFace();
  const top = cube.getBoundingClientRect().top + scrollY - 8;
  if (calm.matches || document.hidden) {
    A.hidden = true; B.hidden = false; B.classList.remove('fadeIn'); void B.offsetWidth; B.classList.add('fadeIn');
    scrollTo(0, Math.min(faceScroll[to] || 0, top > 0 ? faceScroll[to] || 0 : 0)); afterTurn(to); return;
  }
  if (scrollY > top) scrollTo(0, top);
  const d = dir(from, to), th = Math.max(320, innerHeight - Math.max(0, cube.getBoundingClientRect().top));
  turning = true; cube.style.setProperty('--th', th + 'px'); cube.classList.add('turning');
  B.hidden = false; A.classList.add('out' + d); B.classList.add('in' + d);
  setTimeout(() => {
    A.classList.remove('out' + d); B.classList.remove('in' + d); A.hidden = true; cube.classList.remove('turning'); turning = false;
    afterTurn(to);
  }, 500);
}
function afterTurn(to) {
  B_focus(to);
  if (to === 'calendar') setTimeout(renderPrint, 40);
  if (to === 'day') { if (sel === tkey) renderPad(); clearTell('question'); renderTell(); }
  if (to === 'play') openPlay();
  if (to === 'sketch') openSketch();
}
function B_focus(to) { try { $('#face-' + to).focus({ preventScroll: true }); } catch (e) {} }
function renderDots() {
  const dot = (f, on) => { for (const el of document.querySelectorAll(`[data-go="${f}"] .dot`)) el.hidden = !on; };
  const veiled = openedDay !== tkey && inJourney(tkey) && !mine(tkey);
  dot('day', face !== 'day' && (veiled || (theirs(tkey) && !mine(tkey)) || !!(answers[tkey] && answers[tkey][them()] && !answers[tkey][me()])));
  const seenL = store.get(LS_LET) || [], newLetter = letters.some((l) => l.who === them() && l.open && !seenL.includes(l.who + '|' + l.opens));
  dot('together', face !== 'together' && (newLetter || ($('#breath') && $('#breath').classList.contains('invite'))));
  let skyNote = false; try { const q = moonQuarters()[tkey]; skyNote = q === 'full' || q === 'new'; } catch (e) {}
  dot('sky', face !== 'sky' && skyNote);
  dot('play', face !== 'play' && cribNeedsMe());
  dot('sketch', face !== 'sketch' && skNeedsLook());
  for (const f of ['calendar', 'charts', 'base']) dot(f, false);
}
for (const b of document.querySelectorAll('#facebar button')) b.addEventListener('click', () => turn(b.dataset.go));
// swipe left/right turns the ring; never from the drawing pad, the breath circle, a chart wheel or a field
{
  let sx = 0, sy = 0, ok = false;
  $('#cube').addEventListener('touchstart', (e) => { const t = e.touches[0]; ok = e.touches.length === 1 && !e.target.closest('#pad,#breath,.wheel,input,textarea,select,.grid,#cbHand,.cbshow,#sbLive,#sbInks,#chartTabs'); sx = t.clientX; sy = t.clientY; }, { passive: true });
  $('#cube').addEventListener('touchend', (e) => {
    if (!ok) return; ok = false; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    const i = RING.indexOf(face); if (i < 0) { turn('day'); return; }
    turn(RING[(i + (dx < 0 ? 1 : RING.length - 1)) % RING.length]);
  }, { passive: true });
}
// the overview: all eight faces as cards
function openOverview() {
  const sum = {};
  try {
    sum.day = `Day ${Math.max(1, Math.min(99, dayNo(tkey)))} · ` + (mine(tkey) ? (theirs(tkey) ? 'your X is made' : 'your half is drawn') : openedDay === tkey ? 'your half is waiting' : 'today\'s words are sealed');
    sum.calendar = $('#printt').textContent;
    const sealed = letters.filter((l) => l.who === them() && !l.open).length;
    sum.together = sealed ? `${nm(them())} sealed ${sealed === 1 ? 'a letter' : sealed + ' letters'} for you` : 'Heartbeat, breath, letters';
    sum.sky = $('#moonSub').textContent || 'Tonight\'s moon and transits';
    const ch = charts(), pf = ch[me()] && SKY.profection(ch[me()], today);
    sum.charts = pf ? `Your ${pf.houseName.replace(' ', '-')} year, ruled by ${THE(pf.lord)}` : ch.a || ch.b ? 'Today\'s contact, and your charts' : 'Today\'s question, and your charts';
    sum.base = 'Your book of days, sharing, dates';
    sum.sketch = couple.local ? 'Doodles and the pet love book' : skSummary();
    const gb = gameBrief;
    const sc = gb ? ` · you ${gb.pegs[me()]}, ${nm(them())} ${gb.pegs[them()]}` : '';
    sum.play = !gb ? 'Cribbage, live or a move at a time' : gb.phase === 'done' ? `${gb.winner === me() ? 'You' : nm(them())} won game ${gb.n || ''}`.trim()
      : gb.phase === 'show' ? (gb.needs[me()] ? `The show is counted: your deal${sc}` : `The show is counted: ${nm(them())} deals next${sc}`)
      : gb.needs[me()] ? `Your move${sc}` : `${nm(them())}'s move${sc}`;
  } catch (e) {}
  for (const c of document.querySelectorAll('.ovcard')) { c.querySelector('.ovsum').textContent = sum[c.dataset.go] || ''; c.classList.toggle('cur', c.dataset.go === face); }
  const o = $('#overview'); o.hidden = false; for (const c of o.querySelectorAll('.ovcard')) { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; }
  (o.querySelector('.ovcard.cur') || o.querySelector('.ovcard')).focus();
}
function closeOverview() { $('#overview').hidden = true; $('#cubeBtn').focus(); }
$('#cubeBtn').addEventListener('click', openOverview);
$('#ovClose').addEventListener('click', closeOverview);
for (const c of document.querySelectorAll('.ovcard')) c.addEventListener('click', () => { $('#overview').hidden = true; turn(c.dataset.go); });
$('#overview').addEventListener('click', (e) => { if (e.target === $('#overview')) closeOverview(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#overview').hidden) closeOverview(); });

function show(id) {
  for (const s of ['setup', 'invite', 'join', 'app']) $('#' + s).hidden = s !== id;
  // the cube's controls belong to the app screen only
  const app = id === 'app'; $('#facebar').hidden = !app; $('#cubeBtn').hidden = !app; document.body.classList.toggle('hasbar', app);
  if (!app) document.body.classList.remove('slim', 'nofoot');
}

$('#setupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = buildSettings({ start: $('#start').value, nMe: $('#nA').value, nThem: $('#nB').value, bdThem: $('#bdB').value, bdMe: $('#bdA').value, anni: $('#anni').value, meW: 'a', themW: 'b' });
  if (!okKey(s.start)) return;
  const btn = $('#create'); btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const r = await fetch('/api/couple', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create', settings: s }) });
    if (r.status === 503) throw Object.assign(new Error('nodb'), { local: true });
    if (!r.ok) throw new Error('create ' + r.status);
    const { code } = await r.json();
    couple = { code, who: 'a' }; store.set(LS_C, couple); settings = s; marks = {};
    $('#invName').textContent = s.names.b || 'them'; $('#invLink').value = inviteUrl(); show('invite');
  } catch (err) {
    if (err.local) { couple = { code: '', who: 'a', local: true }; store.set(LS_C, couple); settings = s; marks = {}; saveLocal(); start(); }
    else { const p = $('#setupErr'); p.hidden = false; p.textContent = 'Couldn\'t create the calendar. Check your connection and try again.'; }
  } finally { btn.disabled = false; btn.textContent = 'Create our calendar'; }
});
$('#invDone').addEventListener('click', start);

$('#editForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = buildSettings({ start: $('#eStart').value, nMe: $('#eMe').value, nThem: $('#eThem').value, bdThem: $('#eBdThem').value, bdMe: $('#eBdMe').value, anni: $('#eAnni').value, meW: me(), themW: them() });
  if (!okKey(s.start)) return;
  document.activeElement.blur();
  if (!couple.local) {
    const btn = $('#editForm button[type=submit]'); btn.disabled = true; settingsPending++;
    try { await api('POST', { action: 'settings', settings: s }); }
    catch (err) { toast('That didn\'t save. Check your connection and try again.'); return; }
    finally { settingsPending--; btn.disabled = false; }
  }
  settings = s; if (couple.local) saveLocal(); render(); toast('Saved.');
});
$('#whoA').addEventListener('change', () => setWho('a'));
$('#whoB').addEventListener('change', () => setWho('b'));
function setWho(w) {
  if (!couple || couple.local || w === me()) return;
  couple = { ...couple, who: w }; store.set(LS_C, couple); start(); toast(`This phone now draws as ${nm(w)}.`);
}
$('#leave').addEventListener('click', () => {
  if (!$('#leave').dataset.sure) { $('#leave').dataset.sure = '1'; $('#leave').textContent = 'Tap again to disconnect this device. Your calendar stays online.'; return; }
  (async () => { await Promise.race([tellOff(), new Promise((r) => setTimeout(r, 3000))]); store.del(LS_C); couple = null; clearInterval(pollT); location.hash = ''; location.reload(); })();
});

// A Home Screen app keeps its own storage, so it starts empty: let it take the phone's link by paste.
// Safari keeps the copy inside the tap only if the clipboard write starts there, so hand it a pending blob.
$('#copyWidget').addEventListener('click', async () => {
  const get = () => fetch('/widget/our-days.js', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
  try {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': get().then((t) => new Blob([t], { type: 'text/plain' })) })]);
    else await navigator.clipboard.writeText(await get());
    toast('Copied. Paste it into a new script in Scriptable.');
  } catch (e) { toast('That didn\'t copy. Open /widget/our-days.js in Safari and copy it from there.'); }
});
$('#haveForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#haveLink').value.trim(), m = /#((?:me-[ab]|join)-[A-Za-z0-9_-]{32})\s*$/.exec(v), err = $('#haveErr');
  if (!m) { err.hidden = false; err.textContent = 'That isn\'t a calendar link. Copy "Link for this phone" from Settings and sharing on a phone that\'s already in your calendar.'; return; }
  err.hidden = true; $('#haveLink').value = '';
  if (location.hash === '#' + m[1]) handleHash(); else location.hash = m[1];
});
async function handleHash() {
  const h = location.hash.slice(1);
  const j = /^join-([A-Za-z0-9_-]{32})$/.exec(h), m = /^me-([ab])-([A-Za-z0-9_-]{32})$/.exec(h);
  if (!j && !m) return false;
  history.replaceState(null, '', location.pathname);
  const code = j ? j[1] : m[2], who = j ? 'b' : m[1];
  const prev = couple;
  // Opening your own invite link on a phone already in this calendar must not turn it into your partner's phone.
  if (j && prev && !prev.local && prev.code === code) {
    await start();
    toast(prev.who === 'a' ? `That's the invite for ${nm('b')}. Send it to them; this phone stays yours.` : 'This phone is already in your calendar.');
    return true;
  }
  couple = { code, who };
  try {
    const st = await api('GET'); absorb(st);
    $('#joinTitle').textContent = j ? `Join ${st.settings.names.a || 'your person'}'s calendar` : 'Add this device';
    $('#joinText').textContent = j ? `You'll draw your half of each X as ${st.settings.names.b || 'their person'}.` : `This device will draw as ${st.settings.names[who] || 'you'}.`;
    show('join');
    $('#joinYes').onclick = () => { store.set(LS_C, couple); start(); };
    $('#joinNo').onclick = () => { couple = prev; prev ? start() : show('setup'); };
  } catch (e) {
    couple = prev; show(prev ? 'app' : 'setup');
    const msg = e && e.status === 404 ? 'That link didn\'t find a calendar. Copy "Link for this phone" again from Settings and sharing.' : 'Couldn\'t reach the calendar. Check the connection and tap Open again.';
    for (const id of ['#setupErr', '#haveErr']) { const p = $(id); p.hidden = false; p.textContent = msg; }
    if (prev) start();
  }
  return true;
}

async function start() {
  try { await load(); } catch (e) {
    if (e.status === 404) { store.del(LS_C); couple = null; show('setup'); return; }
    const s = $('#sync'); s.hidden = false; s.textContent = 'Can\'t reach the calendar right now. Try again in a moment.'; show('app'); if (!settings) return;
  }
  if (!settings) { show('setup'); return; }
  const n = dayNo(tkey);
  sel = n < 1 ? settings.start : n > 99 ? key((() => { const d = parse(settings.start); d.setDate(d.getDate() + 98); return d; })()) : tkey;
  const d = parse(sel); view = new Date(d.getFullYear(), d.getMonth(), 1);
  show('app'); document.body.classList.add('hasbar'); $('#facebar').hidden = false; $('#cubeBtn').hidden = false; showSync(); render(); markFace();
  if (!couple.local) {
    if (theirs(tkey) && !mine(tkey)) setTimeout(() => toast(`${nm(them())} drew their half today. Yours makes the X.`), 500);
    syncTell(); renderTell(); if (face === 'day') clearTell('question'); clearInterval(pollT);
    pollT = setInterval(async () => { if (document.hidden || pts || holding) return; try { await refresh(); } catch (e) {} }, 12000);
  }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !couple || !settings) return;
  if (face === 'play' || face === 'day') { clearTell(face === 'day' ? 'question' : 'cribbage'); renderTell(); }
  const old = tkey; setToday(); if (old !== tkey && sel === old) select(tkey);
  if (!couple.local) { try { await refresh(old !== tkey); } catch (e) {} }
});
window.addEventListener('hashchange', handleHash);

$('#start').value = key((() => { const d = new Date(today); d.setDate(d.getDate() + 1); return d; })());
// #play (the widget's cribbage board links here) opens straight onto the Play face
const wantPlay = location.hash === '#play';
if (wantPlay) history.replaceState(null, '', location.pathname);
(async () => { if (await handleHash()) return; if (couple) { await start(); if (wantPlay && settings && face !== 'play') turn('play'); } else show('setup'); })();
}
