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
const KIND = { cosmos: 'Look · about a minute', art: 'Look · about a minute', poem: 'Read · under two minutes' };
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
let touches = {}, touchKinds = {}, thanks = {}, letters = [], writing = null, reading = null, lastBeat = 0, drawT0 = 0;
const seenLines = store.get(LS_SEEN) || {};      // day -> partner mark time already replayed

const me = () => (couple && couple.who) || 'a';
const them = () => (me() === 'a' ? 'b' : 'a');
const nm = (w) => (settings && settings.names && settings.names[w]) || (w === me() ? 'You' : 'Your person');
const inviteUrl = () => `${location.origin}/#join-${couple.code}`;
const meUrl = () => `${location.origin}/#me-${couple.who}-${couple.code}`;

// ---------- api ----------
async function api(method, body) {
  const r = await fetch('/api/couple', { method, headers: { 'content-type': 'application/json', ...(couple && couple.code ? { 'x-couple': couple.code } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const e = new Error('api ' + r.status); e.status = r.status; throw e; }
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
  thanks = nt;
  letters = Array.isArray(state.letters) ? state.letters.filter((l) => l && okKey(l.opens) && (l.who === 'a' || l.who === 'b')) : [];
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
  if (sp && C.special[sp.kind]) return { ...C.special[sp.kind], sp };
  const n = dayNo(k); return n >= 1 && n <= 99 ? C.days[n - 1] : null;
}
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
  let st = 0, d = new Date(today); if (!mine(key(d))) d.setDate(d.getDate() - 1);
  while (mine(key(d)) && inJourney(key(d))) { st++; d.setDate(d.getDate() - 1); }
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
  if (showAll) {
    $('#theme').textContent = c.p.theme; $('#ptext').textContent = c.p.text;
    const bs = $('#basis'); bs.textContent = ''; const b = document.createElement('b'); b.textContent = BASIS[c.p.basis] || ''; bs.append(b, '. Source: ' + c.p.source);
    $('#mkind').textContent = KIND[c.m.kind] || 'Take a minute';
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

function renderNotes() {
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

function render() { renderHeader(); renderGrid(); renderContent(); renderSettings(); renderPrint(); renderBeat(); renderThanks(); renderLetters(); renderCharts(); renderBirthForm(); if (typeof renderDots === 'function' && settings) renderDots(); }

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
  if (!SKY || !inJourney(sel)) { card.hidden = true; return; }
  let r; try {
    const ch = charts(), pos = (w) => (w === me() ? 'your' : `${nm(w)}'s`);
    const natal = (settings.dates || []).filter((d) => d.kind === 'birthday' && (d.who === 'a' || d.who === 'b') && !ch[d.who]).map((d) => ({ who: d.who, md: d.md, pos: pos(d.who) }));
    const targets = ['a', 'b'].filter((w) => ch[w]).map((w) => { const pf = SKY.profection(ch[w], parse(sel)); return { label: pos(w), chart: ch[w], lord: pf && pf.lord }; });
    if (ch.comp) targets.push({ label: 'your composite', chart: ch.comp, composite: true });
    r = SKY.day(parse(sel), natal, SKY.personal(parse(sel), targets));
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
    if (x.invite) { const i = document.createElement('p'); i.className = 'inv'; i.textContent = x.invite; d.append(i); }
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
// rings: [{pts, cls}], inner first; lines: [[lonA, lonB, cls]]
function wheel(rings, base, lines) {
  const C = 150, R = 142, r2 = 116, ang = (l) => (180 + (l - base)) * Math.PI / 180, X = (l, r) => (C + r * Math.cos(ang(l))).toFixed(1), Y = (l, r) => (C - r * Math.sin(ang(l))).toFixed(1);
  let h = `<circle cx="${C}" cy="${C}" r="${R}" class="wplate"/><circle cx="${C}" cy="${C}" r="${r2}" class="wline"/>`;
  for (let i = 0; i < 12; i++) { const l = i * 30; h += `<line x1="${X(l, r2)}" y1="${Y(l, r2)}" x2="${X(l, R)}" y2="${Y(l, R)}" class="wline"/><text x="${X(l + 15, 129)}" y="${Y(l + 15, 129)}" class="wsign">${SIGN_G[i] + VS}</text>`; }
  for (const [p, q, cls] of lines || []) h += `<line x1="${X(p, 52)}" y1="${Y(p, 52)}" x2="${X(q, 52)}" y2="${Y(q, 52)}" class="wasp ${cls}"/>`;
  h += `<circle cx="${C}" cy="${C}" r="52" class="wline"/>`;
  rings.forEach((ring, i) => {
    const rad = rings.length === 1 ? 92 : i === 0 ? 70 : 97;
    const ks = Object.keys(ring.pts).sort((x, y) => ring.pts[x] - ring.pts[y]); let last = -99, bump = 0;
    for (const k of ks) {
      const l = ring.pts[k]; bump = l - last < 8 ? (bump ? 0 : 12) : 0; last = l;
      const tr = i === 1 || rings.length === 1 ? [r2 - 7, r2] : [52, 58];
      h += `<line x1="${X(l, tr[0])}" y1="${Y(l, tr[0])}" x2="${X(l, tr[1])}" y2="${Y(l, tr[1])}" class="wtick ${ring.cls}"/><text x="${X(l, rad - (bump ? 11 : 0))}" y="${Y(l, rad - (bump ? 11 : 0))}" class="wpl ${ring.cls}${k.length > 7 ? ' wang' : ''}"><title>${k}</title>${PG(k)}</text>`;
    }
  });
  return h;
}
function renderCharts() {
  const card = $('#chartsCard'); if (!SKY) { card.hidden = true; return; }
  card.hidden = false;
  const ch = charts(), tabs = $('#chartTabs'), have = ['a', 'b'].filter((w) => ch[w]);
  if (!chartTab || (chartTab !== 'us' && !ch[chartTab])) chartTab = ch[me()] ? me() : have[0] || '';
  tabs.textContent = '';
  for (const t of [...have, ...(ch.comp ? ['us'] : [])]) {
    const b = document.createElement('button'); b.className = 'tab' + (t === chartTab ? ' on' : ''); b.setAttribute('aria-pressed', t === chartTab);
    b.textContent = t === 'us' ? 'Together' : t === me() ? `${nm(t)} (you)` : nm(t);
    b.addEventListener('click', () => { chartTab = t; renderCharts(); }); tabs.append(b);
  }
  const body = $('#chartBody'); body.textContent = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 300 300'); svg.setAttribute('class', 'wheel'); svg.setAttribute('role', 'img');
  if (!have.length) { body.append(el('p', 'beatnote', 'Add birth details in Settings to draw your charts: date, time and place. Each of you can add your own.')); return; }
  const pos = (w) => (w === me() ? 'Your' : `${nm(w)}'s`), fmtP = (l) => { const p = SKY.place(l); return `${p.deg}° ${p.sign}`; };
  if (chartTab !== 'us') {
    const c = ch[chartTab];
    svg.innerHTML = wheel([{ pts: c.pts, cls: chartTab === me() ? 'pm' : 'pt' }], c.timeKnown ? c.pts.Ascendant : 0, []);
    svg.setAttribute('aria-label', `${pos(chartTab)} birth chart`); body.append(svg);
    const ul = el('ul', 'plist');
    for (const k of Object.keys(c.pts)) { const li = el('li'); li.append(el('span', 'pg', PG(k)), el('b', '', k), ' ' + fmtP(c.pts[k]) + (k === 'Moon' && !c.timeKnown ? ' (approximate)' : '')); ul.append(li); }
    body.append(ul);
    const pf = SKY.profection(c, today);
    if (pf) {
      const f = (d) => d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
      const y = el('div', 'year'); y.append(el('p', 'keye', `${pos(chartTab)} year · age ${pf.age}`), el('p', 'ytitle', `${[8, 11, 18].includes(pf.house) ? 'An' : 'A'} ${pf.houseName.replace(' ', '-')} year in ${pf.sign}, ruled by ${pf.lord}`), el('p', '', `The tradition reads the ${pf.houseName} as ${pf.topic}. ${f(pf.from)} to ${f(pf.to)}. When ${pf.lord} is active in the sky, the sky card says so.`));
      body.append(y);
    } else body.append(el('p', 'beatnote', 'Without a birth time there is no rising sign, so no houses or profection year. The Moon is approximate.'));
  } else {
    const syn = SKY.synastry(ch[me()] || ch.a, ch[them()] || ch.b).slice(0, 6), A0 = ch[me()] || ch.a, B0 = ch[them()] || ch.b;
    const tense = (a) => a === 'square' || a === 'opposite';
    svg.innerHTML = wheel([{ pts: A0.pts, cls: 'pm' }, { pts: B0.pts, cls: 'pt' }], A0.timeKnown ? A0.pts.Ascendant : 0, syn.map((x) => [A0.pts[x.a], B0.pts[x.b], tense(x.aspect) ? 'tense' : 'flow']));
    svg.setAttribute('aria-label', 'Both charts together, with the closest aspects between them drawn across the centre'); body.append(svg);
    body.append(el('p', 'key', ''));
    body.lastChild.innerHTML = '<i style="background:var(--print)"></i>you, inside <i style="background:var(--gold)"></i>them, outside · lines: solid flows, dashed asks for effort';
    body.append(el('p', 'skyh', 'Where your charts meet'));
    for (const x of syn) {
      const d = el('div', 'tr'); d.append(el('b', '', `Your ${x.a} ${x.aspect} ${nm(them())}'s ${x.b}`), el('p', '', `The tradition reads this as your ${SKY.MEANS[x.a].replace(/^the /, '')} and ${nm(them())}'s ${SKY.MEANS[x.b].replace(/^the /, '')} ${x.verb}.`), el('p', 'inv', x.invite)); body.append(d);
    }
    const cp = ch.comp, cs = SKY.place(cp.pts.Sun).sign, el2 = SKY.SIGNS.indexOf(cs) % 4;
    const ELEM = ['fire: warmth, courage and play', 'earth: steadiness, building and the senses', 'air: conversation, ideas and friendship', 'water: feeling, devotion and depth'];
    body.append(el('p', 'skyh', 'The chart you make together'));
    body.append(el('p', '', `Composite Sun in ${cs}, Moon in ${SKY.place(cp.pts.Moon).sign}${cp.moonApprox ? ' (approximate)' : ''}, Venus in ${SKY.place(cp.pts.Venus).sign}, Mars in ${SKY.place(cp.pts.Mars).sign}${cp.timeKnown ? `, ${SKY.place(cp.pts.Ascendant).sign} rising` : ''}. The composite Sun is read as the relationship's centre; in ${ELEM[el2]}.`));
  }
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
    f.innerHTML = `<p class="lhead"></p><div class="two">${dateField}<div><label>Time <small>if known</small></label><input type="time" class="btime"></div></div><label>Place of birth</label><input class="bplace" autocomplete="off" placeholder="Start typing a city"><div class="bres" role="listbox"></div><p class="beatnote bchosen"></p>`;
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
    if (!a && !b && !ta.a && !ta.b) continue;
    const day = el('section', 'kday');
    const head = el('div', 'khead'); head.innerHTML = xSvg(k, 56);
    const ht = el('div'); ht.append(el('p', 'keye', `Day ${i + 1}`), el('p', 'kdate', long(d))); head.append(ht); day.append(head);
    if (c && c.q) { const q = el('blockquote', 'kq', c.q.t); day.append(q, el('p', 'kcite', `— ${c.q.a}${c.q.s ? ', ' + c.q.s : ''}`)); }
    const addNote = (label, text) => { if (!text) return; const p = el('p', 'knote'); p.append(el('small', '', label), text); day.append(p); };
    if (a) addNote('Your reflection', marks[k][me()].note);
    if (a && b) addNote(`${nm(them())}'s reflection`, marks[k][them()].note);
    if (ta[me()] && ta[me()].text) addNote(`You appreciated about ${nm(them())}`, ta[me()].text);
    if (ta[them()] && ta[them()].text) addNote(`${nm(them())} appreciated about you`, ta[them()].text);
    K.append(day);
  }
  const foot = el('p', 'kfoot', 'Made with Our days, by Ousios with Claude. Your words are yours; the quotes belong to their authors.'); K.append(foot);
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
// ---------- the cube ----------
const RING = ['day', 'calendar', 'together', 'sky'], FACE_NAME = { day: 'The day', calendar: 'Our calendar', together: 'Together', sky: 'The sky', charts: 'Our charts', base: 'Keepsake and settings' };
let face = 'day', turning = false;
const faceScroll = {};
function markFace() {
  for (const b of document.querySelectorAll('#facebar button')) b.setAttribute('aria-current', b.dataset.go === face ? 'true' : 'false');
  $('#cubeName').textContent = FACE_NAME[face];
  renderDots();
}
function dir(from, to) {
  if (to === 'charts') return 'D'; if (to === 'base') return 'U';
  if (from === 'charts') return 'U'; if (from === 'base') return 'D';
  const a = RING.indexOf(from), b = RING.indexOf(to), fwd = (b - a + 4) % 4;
  return fwd <= 2 ? 'L' : 'R';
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
  if (to === 'day' && sel === tkey) renderPad();
}
function B_focus(to) { try { $('#face-' + to).focus({ preventScroll: true }); } catch (e) {} }
function renderDots() {
  const dot = (f, on) => { for (const el of document.querySelectorAll(`[data-go="${f}"] .dot`)) el.hidden = !on; };
  const veiled = openedDay !== tkey && inJourney(tkey) && !mine(tkey);
  dot('day', face !== 'day' && (veiled || (theirs(tkey) && !mine(tkey))));
  const seenL = store.get(LS_LET) || [], newLetter = letters.some((l) => l.who === them() && l.open && !seenL.includes(l.who + '|' + l.opens));
  dot('together', face !== 'together' && (newLetter || ($('#breath') && $('#breath').classList.contains('invite'))));
  let skyNote = false; try { const q = moonQuarters()[tkey]; skyNote = q === 'full' || q === 'new'; } catch (e) {}
  dot('sky', face !== 'sky' && skyNote);
  for (const f of ['calendar', 'charts', 'base']) dot(f, false);
}
for (const b of document.querySelectorAll('#facebar button')) b.addEventListener('click', () => turn(b.dataset.go));
// swipe left/right turns the ring; never from the drawing pad, the breath circle, a chart wheel or a field
{
  let sx = 0, sy = 0, ok = false;
  $('#cube').addEventListener('touchstart', (e) => { const t = e.touches[0]; ok = e.touches.length === 1 && !e.target.closest('#pad,#breath,.wheel,input,textarea,select,.grid'); sx = t.clientX; sy = t.clientY; }, { passive: true });
  $('#cube').addEventListener('touchend', (e) => {
    if (!ok) return; ok = false; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    const i = RING.indexOf(face); if (i < 0) { turn('day'); return; }
    turn(RING[(i + (dx < 0 ? 1 : 3)) % 4]);
  }, { passive: true });
}
// the overview: all six faces as cards
function openOverview() {
  const sum = {};
  try {
    sum.day = `Day ${Math.max(1, Math.min(99, dayNo(tkey)))} · ` + (mine(tkey) ? (theirs(tkey) ? 'your X is made' : 'your half is drawn') : openedDay === tkey ? 'your half is waiting' : 'today\'s words are sealed');
    sum.calendar = $('#printt').textContent;
    const sealed = letters.filter((l) => l.who === them() && !l.open).length;
    sum.together = sealed ? `${nm(them())} sealed ${sealed === 1 ? 'a letter' : sealed + ' letters'} for you` : 'Heartbeat, breath, letters';
    sum.sky = $('#moonSub').textContent || 'Tonight\'s moon and transits';
    const ch = charts(), pf = ch[me()] && SKY.profection(ch[me()], today);
    sum.charts = pf ? `Your ${pf.houseName.replace(' ', '-')} year, ruled by ${pf.lord}` : ch.comp ? 'Both charts and your composite' : 'Add birth details to draw them';
    sum.base = 'Your book of days, sharing, dates';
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

function show(id) { for (const s of ['setup', 'invite', 'join', 'app']) $('#' + s).hidden = s !== id; }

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
  settings = s; document.activeElement.blur(); render(); toast('Saved.');
  if (couple.local) saveLocal(); else api('POST', { action: 'settings', settings: s }).catch(() => toast('That didn\'t save. Try again.'));
});
$('#whoA').addEventListener('change', () => setWho('a'));
$('#whoB').addEventListener('change', () => setWho('b'));
function setWho(w) {
  if (!couple || couple.local || w === me()) return;
  couple = { ...couple, who: w }; store.set(LS_C, couple); start(); toast(`This phone now draws as ${nm(w)}.`);
}
$('#leave').addEventListener('click', () => {
  if (!$('#leave').dataset.sure) { $('#leave').dataset.sure = '1'; $('#leave').textContent = 'Tap again to disconnect this device. Your calendar stays online.'; return; }
  store.del(LS_C); couple = null; clearInterval(pollT); location.hash = ''; location.reload();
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
    const p = $('#setupErr'); p.hidden = false; p.textContent = 'That link didn\'t work. Ask for a fresh one from Settings and sharing.';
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
    clearInterval(pollT);
    pollT = setInterval(async () => { if (document.hidden || pts || holding) return; try { absorb(await api('GET')); render(); } catch (e) {} }, 12000);
  }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !couple || !settings) return;
  const old = tkey; setToday(); if (old !== tkey && sel === old) select(tkey);
  if (!couple.local) { try { absorb(await api('GET')); render(); } catch (e) {} }
});
window.addEventListener('hashchange', handleHash);

$('#start').value = key((() => { const d = new Date(today); d.setDate(d.getDate() + 1); return d; })());
(async () => { if (await handleHash()) return; if (couple) start(); else show('setup'); })();
}
