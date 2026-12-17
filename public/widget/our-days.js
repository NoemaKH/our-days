// Our days: a Home Screen and Lock Screen widget for Scriptable (https://scriptable.app, free).
// It shows the day, both of your lines drawn as you drew them, and the day's quote.
//
// Set up, once per phone:
//   1. In Our days, open Settings and sharing and copy "Link for this phone".
//   2. In Scriptable, tap +, paste this whole script, name it "Our days" and run it (the play button).
//      It asks for the link: paste it and tap Save. The link is kept in this phone's Keychain,
//      never in the script, so the script itself holds nothing private.
//   3. Long-press the Home Screen, tap Edit, then Add Widget, choose Scriptable and pick a size.
//      Long-press the new widget, tap Edit Widget, and set Script to "Our days".
// Run the script again in Scriptable any time to preview it or change the link.
//
// The cribbage board: in Edit Widget, type cribbage in Parameter. That widget then shows the
// board with both pegs where they stand and whose move it is, and opens straight onto the game.
//
// It reads the same calendar the app does, with the link's private code, and changes nothing.
// iPhone decides when widgets refresh; it asks for a fresh look about every 15 minutes.

const SITE = 'https://our-99-days.vercel.app';
const KEY = 'ourdays.link';
const COL = { bg1: '#14386B', bg2: '#0E1E36', ink: '#F5F1E6', mute: '#A9B8D0', mine: '#A9C3EA', theirs: '#F2DE9E', guide: '#2C4A78' };
const DEF = { a: '12,12 88,88', b: '88,12 12,88' };

// ---------- pure parts (no Scriptable APIs) ----------
function parseLink(s) {
  const m = /#me-([ab])-([A-Za-z0-9_-]{32})\s*$/.exec(String(s || '').trim());
  return m ? { who: m[1], code: m[2] } : null;
}
const pad2 = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function dayNo(start, now) {
  const [y, m, d] = String(start).split('-').map(Number);
  const s = new Date(y, m - 1, d), t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((t - s) / 864e5) + 1;
}
function okPath(p) { return typeof p === 'string' && /^(\d{1,3},\d{1,3} ?){2,40}$/.test(p.trim()); }
function summarize(state, content, link, now) {
  const me = link.who, them = me === 'a' ? 'b' : 'a';
  const names = (state.settings && state.settings.names) || {}, other = names[them] || 'your person';
  const n = dayNo(state.settings.start, now), k = keyOf(now);
  const marks = {}; for (const m of state.marks || []) if (m.day === k && (m.who === 'a' || m.who === 'b')) marks[m.who] = m;
  const line = (w) => (marks[w] ? (okPath(marks[w].path) ? marks[w].path.trim() : DEF[marks[w].dir || w]) : '');
  const mine = line(me), theirs = line(them);
  let status;
  if (n < 1) status = `${1 - n} ${1 - n === 1 ? 'day' : 'days'} until day one.`;
  else if (n > 99) status = 'All ninety-nine days, done together.';
  else if (mine && theirs) status = 'Crossed off together.';
  else if (mine) status = `Your half is drawn. ${other}'s is still to come.`;
  else if (theirs) status = `${other} drew a half. Yours makes the X.`;
  else status = 'Draw your half today.';
  const game = state.game && state.game.needs && state.game.phase !== 'done' ? state.game : null;
  if (game && game.needs[me]) status += game.phase === 'show' ? ' Your deal in cribbage.' : ' Your move in cribbage.';
  const day = n >= 1 && n <= 99 && content && content.days ? content.days[n - 1] : null;
  return {
    n, status, mine, theirs, inJourney: n >= 1 && n <= 99,
    quote: day ? day.q.t : '', author: day ? day.q.a : '',
    prompt: day ? String(day.p.text).replace(/\{them\}/g, other) : '',
  };
}
// the cribbage board's state, in words, for this phone
function gameView(state, me) {
  const them = me === 'a' ? 'b' : 'a', names = (state.settings && state.settings.names) || {}, other = names[them] || 'your person';
  const g = state.game;
  if (!g || !g.pegs) return { has: false, other, line: 'No game on the table yet.', sub: 'Tap to deal you both in.', pegs: { me: [0, 0], them: [0, 0] }, turn: false };
  const back = g.back || { a: 0, b: 0 }, pegs = { me: [g.pegs[me], back[me] || 0], them: [g.pegs[them], back[them] || 0] };
  const mine = !!(g.needs && g.needs[me]);
  let line;
  if (g.phase === 'done') line = g.winner === me ? `You won game ${g.n || ''}!`.replace(' !', '!') : `${other} won game ${g.n || ''}.`.replace(' .', '.');
  else if (g.phase === 'show') line = mine ? 'The hand is counted. Your deal.' : `The hand is counted. ${other} deals next.`;
  else if (g.phase === 'discard') line = mine ? 'Your move: two cards for the crib.' : `Waiting for ${other} to choose for the crib.`;
  else line = mine ? 'Your move.' : `${other}'s move.`;
  return { has: true, other, line, sub: `You ${pegs.me[0]} · ${other} ${pegs.them[0]}`, pegs, turn: mine && g.phase !== 'done', done: g.phase === 'done' };
}
// the board's two spiral arms, as the app draws them (crib-art.js boardGeometry), in a 360 box
function boardGeo() {
  const C = 180, R0 = 164, RMIN = 38, b = 5.75, TH = (R0 - RMIN) / b;
  const arm = (phase) => {
    const pts = [], len = [0];
    for (let t = 0; t <= TH + 1e-9; t += 0.04) { const r = R0 - b * t, a = t + phase; pts.push([C + r * Math.cos(a), C + r * Math.sin(a)]); }
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (d) => { let lo = 0, hi = len.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] < d) lo = m; else hi = m; } const f = (d - len[lo]) / ((len[hi] - len[lo]) || 1); return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f]; };
    const total = len[len.length - 1], unit = (total - 8) / (120 + 23 * 0.55);
    const dist = (k) => (k <= 0 ? 0 : 8 + (k - 1) * unit + Math.floor((k - 1) / 5) * 0.55 * unit);
    const hole = (k) => (k >= 121 ? [C, C] : at(dist(Math.max(0, Math.min(120, k)))));
    return { pts, hole };
  };
  return { C, a: arm(0), b: arm(Math.PI) };
}
function parseDays(js) {
  const i = js.indexOf('window.OUR_DAYS='), j = js.lastIndexOf(';');
  if (i < 0 || j < i) throw new Error('days.js changed shape');
  return JSON.parse(js.slice(i + 'window.OUR_DAYS='.length, j));
}

// ---------- Scriptable parts ----------
const fm = FileManager.local();
const cachePath = (n) => fm.joinPath(fm.cacheDirectory(), n);
function readCache(n) { try { const p = cachePath(n); return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; } catch (e) { return null; } }
function writeCache(n, v) { try { fm.writeString(cachePath(n), JSON.stringify(v)); } catch (e) {} }

async function askLink(current) {
  const a = new Alert();
  a.title = 'Our days';
  a.message = 'Paste "Link for this phone" from Settings and sharing in Our days. It stays in this phone\'s Keychain.';
  a.addTextField(`${SITE}/#me-…`, current || '');
  a.addAction('Save'); a.addCancelAction('Cancel');
  if ((await a.present()) === -1) return null;
  const v = a.textFieldValue(0).trim();
  if (!parseLink(v)) { const e = new Alert(); e.title = 'That isn\'t a phone link'; e.message = 'It ends in #me- followed by a letter and a long code.'; e.addAction('OK'); await e.present(); return null; }
  Keychain.set(KEY, v); return v;
}

async function load(link) {
  let state = null, content = readCache('ourdays-days.json'), offline = false;
  try {
    const r = new Request(`${SITE}/api/couple`); r.headers = { 'x-couple': link.code }; r.timeoutInterval = 15;
    const s = await r.loadJSON();
    if (r.response && r.response.statusCode === 200 && s && s.settings) { state = s; writeCache('ourdays-state.json', s); }
    else if (r.response && r.response.statusCode === 404) return { error: 'That calendar wasn\'t found. Run the script in Scriptable to check the link.' };
  } catch (e) {}
  if (!state) { state = readCache('ourdays-state.json'); offline = true; }
  if (!content || content.day !== keyOf(new Date())) {
    try { const r = new Request(`${SITE}/days.js`); r.timeoutInterval = 15; content = { day: keyOf(new Date()), data: parseDays(await r.loadString()) }; writeCache('ourdays-days.json', content); } catch (e) {}
  }
  if (!state) return { error: 'Can\'t reach Our days right now.' };
  return { state, content: content && content.data, offline };
}

function xImage(sum, size) {
  const c = new DrawContext(); c.size = new Size(size, size); c.opaque = false; c.respectScreenScale = true;
  const s = size / 100, w = Math.max(4, size * 0.085);
  const stroke = (pts, col, width) => {
    const P = pts.trim().split(/\s+/).map((p) => { const [x, y] = p.split(',').map(Number); return new Point(x * s, y * s); });
    const path = new Path(); path.addLines(P); c.addPath(path); c.setStrokeColor(new Color(col)); c.setLineWidth(width); c.strokePath();
    c.setFillColor(new Color(col)); for (const q of [P[0], P[P.length - 1]]) c.fillEllipse(new Rect(q.x - width / 2, q.y - width / 2, width, width));
  };
  stroke(DEF.a, COL.guide, w * 0.35); stroke(DEF.b, COL.guide, w * 0.35);
  if (sum.theirs) stroke(sum.theirs, COL.theirs, w);
  if (sum.mine) stroke(sum.mine, COL.mine, w);
  return c.getImage();
}

const BOARD = { night: '#0B1630', indigo: '#1B2D55', prussian: '#14386B', foam: '#E9F0F2', gold: '#E2C27A' };
// size is in points, the size it shows at: iPhone refuses a widget whose image is much larger than the widget
function boardImage(view, me, size, labels) {
  const c = new DrawContext(); c.size = new Size(size, size); c.opaque = false; c.respectScreenScale = true;
  const k = size / 360, G = boardGeo(), them = me === 'a' ? 'b' : 'a';
  const col = (hex, a) => new Color(hex, a == null ? 1 : a);
  const disc = (x, y, r, fill) => { c.setFillColor(fill); c.fillEllipse(new Rect((x - r) * k, (y - r) * k, 2 * r * k, 2 * r * k)); };
  c.setFillColor(col(BOARD.night)); c.fillRect(new Rect(0, 0, size, size));
  for (let r = 170; r > 0; r -= 17) disc(180, 180, r, col('#3D5D8A', 0.05));
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 50; i++) { const x = rnd() * 360, y = rnd() * 220, r = rnd() < 0.85 ? 0.7 : 1.4; disc(x, y, r, col(rnd() < 0.3 ? BOARD.gold : BOARD.foam, 0.5 + rnd() * 0.5)); }
  // woodblock waves in the lower half
  for (let row = 0; row < 9; row++) for (let i = -1; i < 14; i++) {
    const cx = i * 28 + (row % 2) * 14, cy = 222 + row * 16, p = new Path();
    p.move(new Point((cx - 14) * k, cy * k)); p.addCurve(new Point((cx + 14) * k, cy * k), new Point((cx - 14) * k, (cy - 18.7) * k), new Point((cx + 14) * k, (cy - 18.7) * k)); p.closeSubpath();
    c.addPath(p); c.setFillColor(col(row % 3 === 0 ? BOARD.indigo : BOARD.prussian, Math.min(1, 0.35 + row * 0.09))); c.fillPath();
    const q = new Path(); q.move(new Point((cx - 8) * k, cy * k)); q.addCurve(new Point((cx + 8) * k, cy * k), new Point((cx - 8) * k, (cy - 10.7) * k), new Point((cx + 8) * k, (cy - 10.7) * k));
    c.addPath(q); c.setStrokeColor(col(BOARD.foam, 0.12 + row * 0.03)); c.setLineWidth(Math.max(0.6, 0.9 * k)); c.strokePath();
  }
  const lane = { [me]: COL.mine, [them]: COL.theirs };
  for (const w of ['a', 'b']) {
    const p = new Path(); p.addLines(G[w].pts.map(([x, y]) => new Point(x * k, y * k)));
    c.addPath(p); c.setStrokeColor(col(lane[w], 0.3)); c.setLineWidth(15 * k); c.strokePath();
  }
  disc(180, 180, 40, col(BOARD.gold, 0.12)); disc(180, 180, 26, col(BOARD.gold, 0.18)); disc(180, 180, 15, col(BOARD.gold));
  for (const w of ['a', 'b']) for (let h = 0; h <= 120; h++) { const [x, y] = G[w].hole(h); disc(x, y, h % 5 === 0 && h ? 2.8 : 2.2, col(lane[w], 0.55)); disc(x, y, h % 5 === 0 && h ? 1.9 : 1.4, col(BOARD.night)); }
  // the pegs: back pegs paler, front pegs larger with a highlight
  for (const [w, pg] of [[them, view.pegs.them], [me, view.pegs.me]]) {
    const [bx, by] = G[w].hole(pg[1]), [fx, fy] = G[w].hole(pg[0]);
    disc(bx, by, 6.4, col(BOARD.night)); disc(bx, by, 5.2, col(lane[w], 0.8));
    disc(fx, fy, 15, col('#FFFFFF', 0.18)); disc(fx, fy, 9, col(BOARD.night)); disc(fx, fy, 7.6, col(lane[w])); disc(fx - 2.2, fy - 2.2, 2.4, col('#FFFFFF', 0.85));
  }
  if (labels && size >= 120) {
    c.setFont(Font.boldSystemFont(Math.max(7, 12 * k))); c.setTextColor(col(lane[me]));
    c.drawText(labels[me], new Point((me === 'a' ? 318 : 6) * k, (me === 'a' ? 150 : 190) * k));
    c.setTextColor(col(lane[them])); c.drawText(labels[them], new Point((them === 'a' ? 318 : 6) * k, (them === 'a' ? 150 : 190) * k));
  }
  return c.getImage();
}
function buildBoard(family, data) {
  const w = new ListWidget(); w.url = `${SITE}/#play`; w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
  const accessory = family && family.startsWith('accessory');
  if (!accessory) { const g = new LinearGradient(); g.colors = [new Color(COL.bg1), new Color(COL.bg2)]; g.locations = [0, 1]; w.backgroundGradient = g; w.setPadding(12, 12, 12, 12); }
  if (data.error) { text(w, 'Cribbage', Font.boldSystemFont(15), COL.theirs); w.addSpacer(6); text(w, data.error, Font.systemFont(12), COL.ink, 4); return w; }
  const me = data.link.who, v = gameView(data.state, me), labels = { [me]: 'You', [me === 'a' ? 'b' : 'a']: v.other.slice(0, 10) };
  const turnCol = v.turn ? COL.mine : COL.ink;
  if (family === 'accessoryInline') { w.addText(v.has ? `Cribbage · ${v.turn ? 'your move' : v.line.replace(/\.$/, '')} · ${v.pegs.me[0]}–${v.pegs.them[0]}` : 'Cribbage · no game yet'); return w; }
  if (family === 'accessoryCircular') { w.addSpacer(); const t = w.addText(v.has ? String(v.pegs.me[0]) : '♠'); t.font = Font.boldSystemFont(20); t.centerAlignText(); w.addSpacer(); return w; }
  if (family === 'accessoryRectangular') { const a = w.addText(v.has ? v.sub : 'Cribbage'); a.font = Font.boldSystemFont(14); const b = w.addText(v.line); b.font = Font.systemFont(12); b.lineLimit = 2; return w; }
  if (family === 'small') {
    const r = w.addStack(); r.addSpacer(); const im = r.addImage(boardImage(v, me, 96)); im.imageSize = new Size(96, 96); im.cornerRadius = 12; r.addSpacer();
    w.addSpacer(4); text(w, v.line, Font.semiboldSystemFont ? Font.semiboldSystemFont(12) : Font.boldSystemFont(12), turnCol, 2);
    text(w, v.sub, Font.mediumSystemFont(10), COL.mute, 1);
  } else if (family === 'large') {
    text(w, 'Cribbage', Font.boldSystemFont(17), COL.theirs); w.addSpacer(8);
    const r = w.addStack(); r.addSpacer(); const im = r.addImage(boardImage(v, me, 250, labels)); im.imageSize = new Size(250, 250); im.cornerRadius = 22; r.addSpacer();
    w.addSpacer(10); text(w, v.line, Font.boldSystemFont(17), turnCol, 2); text(w, v.sub, Font.mediumSystemFont(13), COL.mute, 1);
  } else {
    const row = w.addStack(); row.layoutHorizontally(); row.centerAlignContent();
    const im = row.addImage(boardImage(v, me, 132, labels)); im.imageSize = new Size(132, 132); im.cornerRadius = 16;
    row.addSpacer(12);
    const right = row.addStack(); right.layoutVertically();
    text(right, 'Cribbage', Font.boldSystemFont(15), COL.theirs); right.addSpacer(6);
    text(right, v.sub, Font.boldSystemFont(16), COL.ink, 1); right.addSpacer(6);
    text(right, v.line, Font.mediumSystemFont(13), turnCol, 3);
  }
  if (data.offline) { w.addSpacer(4); text(w, 'Offline: showing the last look.', Font.systemFont(9), COL.mute, 1); }
  return w;
}

function text(stack, t, font, color, lines) { const x = stack.addText(t); x.font = font; x.textColor = new Color(color); if (lines) x.lineLimit = lines; x.minimumScaleFactor = 0.75; return x; }
function dayHead(stack, sum, big) {
  const h = stack.addStack(); h.layoutHorizontally(); h.bottomAlignContent();
  if (sum.inJourney) { text(h, `Day ${sum.n}`, Font.boldSystemFont(big), COL.theirs); h.addSpacer(4); text(h, 'of 99', Font.mediumSystemFont(12), COL.mute); }
  else text(h, 'Our days', Font.boldSystemFont(big * 0.8), COL.theirs);
}

function build(family, data) {
  const w = new ListWidget(); w.url = `${SITE}/`; w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
  const accessory = family && family.startsWith('accessory');
  if (!accessory) { const g = new LinearGradient(); g.colors = [new Color(COL.bg1), new Color(COL.bg2)]; g.locations = [0, 1]; w.backgroundGradient = g; w.setPadding(14, 14, 14, 14); }
  if (data.error) { text(w, 'Our days', Font.boldSystemFont(15), COL.theirs); w.addSpacer(6); text(w, data.error, Font.systemFont(12), COL.ink, 4); return w; }
  const sum = summarize(data.state, data.content, data.link, new Date());
  const done = sum.mine && sum.theirs;
  if (family === 'accessoryInline') { w.addText(sum.inJourney ? `Day ${sum.n} · ${done ? 'crossed off together' : sum.mine ? 'your half drawn' : 'draw your half'}` : sum.status); return w; }
  if (family === 'accessoryCircular') { w.addSpacer(); const t = w.addText(sum.inJourney ? String(sum.n) : '✕'); t.font = Font.boldSystemFont(20); t.centerAlignText(); w.addSpacer(); return w; }
  if (family === 'accessoryRectangular') { const a = w.addText(sum.inJourney ? `Day ${sum.n} of 99` : 'Our days'); a.font = Font.boldSystemFont(14); const b = w.addText(sum.status); b.font = Font.systemFont(12); b.lineLimit = 2; return w; }

  if (family === 'small' || !family) {
    dayHead(w, sum, 24); w.addSpacer();
    const r = w.addStack(); r.addSpacer(); const im = r.addImage(xImage(sum, 160)); im.imageSize = new Size(64, 64); r.addSpacer();
    w.addSpacer(); text(w, sum.status, Font.mediumSystemFont(11), COL.ink, 2);
  } else {
    const row = w.addStack(); row.layoutHorizontally(); row.topAlignContent();
    const left = row.addStack(); left.layoutVertically(); dayHead(left, sum, family === 'large' ? 28 : 24); left.addSpacer(8);
    const im = left.addImage(xImage(sum, 200)); im.imageSize = new Size(family === 'large' ? 96 : 76, family === 'large' ? 96 : 76);
    row.addSpacer(14);
    const right = row.addStack(); right.layoutVertically();
    if (sum.quote) { text(right, sum.quote, new Font('Georgia-Italic', family === 'large' ? 17 : 14), COL.ink, family === 'large' ? 6 : 4); right.addSpacer(4); text(right, `— ${sum.author}`, Font.mediumSystemFont(11), COL.mute, 1); }
    right.addSpacer(); text(right, sum.status, Font.mediumSystemFont(11), COL.theirs, 2);
    if (family === 'large' && sum.prompt) { w.addSpacer(12); text(w, sum.prompt, new Font('Georgia', 14), COL.mute, 7); }
  }
  if (data.offline) { w.addSpacer(4); text(w, 'Offline: showing the last look.', Font.systemFont(9), COL.mute, 1); }
  return w;
}

async function main() {
  let linkText = Keychain.contains(KEY) ? Keychain.get(KEY) : '';
  const param = String(args.widgetParameter || '');
  if (parseLink(param)) linkText = param;
  let board = /crib|board|play/i.test(param.replace(/#me-.*$/, ''));
  if (config.runsInApp) {
    if (!parseLink(linkText)) linkText = await askLink('');
    else {
      const a = new Alert(); a.title = 'Our days'; a.addAction('Preview the widget'); a.addAction('Preview the cribbage board'); a.addAction('Change the link'); a.addCancelAction('Done');
      const i = await a.present(); if (i === -1) return Script.complete(); if (i === 1) board = true; if (i === 2) linkText = (await askLink(linkText)) || linkText;
    }
  }
  const link = parseLink(linkText);
  const data = link ? Object.assign(await load(link), { link }) : { error: 'Open Scriptable and run Our days once to paste your link.' };
  let w;
  try { w = (board ? buildBoard : build)(config.widgetFamily || 'medium', data); }
  catch (e) { w = new ListWidget(); const t = w.addText(`Our days couldn't draw this widget: ${e.message || e}`); t.font = Font.systemFont(11); t.textColor = new Color(COL.ink); const g = new LinearGradient(); g.colors = [new Color(COL.bg1), new Color(COL.bg2)]; g.locations = [0, 1]; w.backgroundGradient = g; }
  if (config.runningInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
}
await main();
