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
const LS_C = 'ourdays.couple', LS_LOCAL = 'ourdays.local', LS_OPEN = 'ourdays.opened';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };

let today, tkey;
function setToday() { const n = new Date(); today = new Date(n.getFullYear(), n.getMonth(), n.getDate()); tkey = key(today); }
setToday();

let couple = store.get(LS_C);            // {code, who:'a'|'b', local?:true}
let settings = null, marks = {};         // marks[day][who] = {path, dir, note, at}
let shared = false, sel = tkey, view = null, pts = null, pollT = null;
let openedDay = store.get(LS_OPEN) || '';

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
function cleanMark(v) { return { path: okPath(v.path) ? v.path.trim() : '', dir: v.dir === 'a' || v.dir === 'b' ? v.dir : '', note: String(v.note || '').slice(0, 2000), at: Number(v.at) || 0 }; }
function absorb(state) {
  settings = state.settings; shared = !!state.shared;
  const next = {};
  for (const m of state.marks || []) if (okKey(m.day) && (m.who === 'a' || m.who === 'b')) (next[m.day] ??= {})[m.who] = cleanMark(m);
  // keep a note being typed from being overwritten by a poll
  const ta = $('#note');
  if (document.activeElement === ta && marks[sel] && marks[sel][me()] && next[sel] && next[sel][me()]) next[sel][me()].note = marks[sel][me()].note;
  marks = next;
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
  let h = '';
  for (let i = 0; i < first; i++) h += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, m, d), k = key(dt), a = mine(k), b = theirs(k), fut = dt > today, inj = inJourney(k);
    const c = ['day', a && b && 'both', fut && 'fut', !inj && 'out', inj && specialOf(k) && 'spec', k === tkey && 'today', k === tkey && b && !a && 'wait', k === sel && 'sel'].filter(Boolean).join(' ');
    const lab = long(dt) + (inj ? `, day ${dayNo(k)}` : ', outside your 99 days') + (a && b ? ', crossed off by you both' : a ? ', your half drawn' : b ? ', their half drawn' : '');
    let lines = '';
    if (b) lines += `<polyline class="t" points="${lineOf(marks[k][them()], 'b')}"/>`;
    if (a) lines += `<polyline class="m" points="${lineOf(marks[k][me()], 'a')}"/>`;
    h += `<button class="${c}" data-k="${k}" aria-label="${lab}"${inj ? '' : ' disabled'}><svg viewBox="0 0 100 100" aria-hidden="true">${lines}</svg><span class="n">${d}</span></button>`;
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
  $('#open').hidden = !veiled;
  $('#promptCard').hidden = !showAll; $('#mediaCard').hidden = !showAll;
  if (showAll) {
    $('#theme').textContent = c.p.theme; $('#ptext').textContent = c.p.text;
    const bs = $('#basis'); bs.textContent = ''; const b = document.createElement('b'); b.textContent = BASIS[c.p.basis] || ''; bs.append(b, '. Source: ' + c.p.source);
    $('#mkind').textContent = KIND[c.m.kind] || 'Take a minute';
    $('#mtitle').textContent = c.m.title; $('#mby').textContent = c.m.by; $('#mnote').textContent = c.m.note;
    const l = $('#mlink'); if (/^https:\/\//.test(c.m.url)) { l.href = c.m.url; l.hidden = false; } else l.hidden = true;
  }
  renderPad(); renderNotes();
}

function renderPad() {
  const dt = parse(sel), fut = dt > today, a = mine(sel), b = theirs(sel), nd = need(sel), inj = inJourney(sel);
  const p = $('#pad'); p.classList.toggle('off', fut || a || !inj);
  let h = `<text x="50" y="50" text-anchor="middle" dominant-baseline="central">${dt.getDate()}</text>`;
  if (!fut && !a && inj) h += `<polyline class="guide" points="${DEF[nd || 'a']}"/>`;
  if (b) h += `<polyline class="t" points="${lineOf(marks[sel][them()], 'b')}"/>`;
  if (a) h += `<polyline class="m" points="${lineOf(marks[sel][me()], 'a')}"/>`;
  if (pts && pts.length > 1) h += `<polyline class="live" points="${pts.map((q) => q.map(Math.round).join(',')).join(' ')}"/>`;
  p.innerHTML = h;
  if (!pts) {
    const hn = $('#hint'); hn.className = '';
    hn.textContent = !inj ? 'Only your ninety-nine days can be crossed off.' : fut ? 'This day opens later. You can draw on it then.' : a ? (b ? 'Your X is complete.' : 'Your half is drawn. Their line will meet yours.') : b ? `${nm(them())} drew their half. Draw yours across it, ${CORNERS[nd]}.` : 'Draw your half of the X, corner to corner.';
  }
  $('#erase').hidden = !a || fut;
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

function render() { renderHeader(); renderGrid(); renderContent(); renderSettings(); }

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

// ---------- writes ----------
async function writeMark(k) {
  const v = marks[k] && marks[k][me()];
  if (couple.local) { saveLocal(); return; }
  try { if (v) await api('POST', { action: 'mark', day: k, who: me(), ...v }); else await api('POST', { action: 'unmark', day: k, who: me() }); }
  catch (e) { $('#sync').hidden = false; $('#sync').textContent = 'That didn\'t save. Check your connection and try again.'; }
}
function markOpened() { openedDay = tkey; store.set(LS_OPEN, tkey); }
function commit(path, dir) {
  const k = sel, completes = theirs(k);
  (marks[k] ??= {})[me()] = { note: '', at: Date.now(), dir, path };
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
  commit(keep.map((q) => q.map(Math.round).join(',')).join(' '), dir);
}
padEl.addEventListener('pointerdown', (e) => { if (!canDraw()) return; e.preventDefault(); try { padEl.setPointerCapture(e.pointerId); } catch (x) {} pts = [pt(e)]; $('#hint').className = ''; $('#hint').textContent = 'Keep going…'; renderPad(); });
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
function select(k) { sel = k; const d = parse(k); view = new Date(d.getFullYear(), d.getMonth(), 1); pts = null; render(); }
$('#grid').addEventListener('click', (e) => { const b = e.target.closest('.day'); if (!b || b.disabled) return; select(b.dataset.k); });
$('#prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderGrid(); });
$('#next2').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderGrid(); });
$('#open').addEventListener('click', () => { markOpened(); renderContent(); buzz(12); });
$('#erase').addEventListener('click', erase);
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

// ---------- setup, join, settings ----------
const mdOf = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v.slice(5) : '');
function buildSettings(o) {
  const dates = [];
  if (mdOf(o.bdThem)) dates.push({ md: mdOf(o.bdThem), kind: 'birthday', who: o.themW });
  if (mdOf(o.bdMe)) dates.push({ md: mdOf(o.bdMe), kind: 'birthday', who: o.meW });
  if (mdOf(o.anni)) dates.push({ md: mdOf(o.anni), kind: 'anniversary', who: '' });
  return { start: o.start, names: { [o.meW]: o.nMe.trim().slice(0, 40), [o.themW]: o.nThem.trim().slice(0, 40) }, dates };
}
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
  show('app'); showSync(); render();
  if (!couple.local) {
    if (theirs(tkey) && !mine(tkey)) setTimeout(() => toast(`${nm(them())} drew their half today. Yours makes the X.`), 500);
    clearInterval(pollT);
    pollT = setInterval(async () => { if (document.hidden || pts) return; try { absorb(await api('GET')); render(); } catch (e) {} }, 20000);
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
