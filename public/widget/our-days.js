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
  if (game && game.needs[me]) status += ' Your move in cribbage.';
  const day = n >= 1 && n <= 99 && content && content.days ? content.days[n - 1] : null;
  return {
    n, status, mine, theirs, inJourney: n >= 1 && n <= 99,
    quote: day ? day.q.t : '', author: day ? day.q.a : '',
    prompt: day ? String(day.p.text).replace(/\{them\}/g, other) : '',
  };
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
  if (args.widgetParameter && parseLink(args.widgetParameter)) linkText = args.widgetParameter;
  if (config.runsInApp) {
    if (!parseLink(linkText)) linkText = await askLink('');
    else {
      const a = new Alert(); a.title = 'Our days'; a.addAction('Preview the widget'); a.addAction('Change the link'); a.addCancelAction('Done');
      const i = await a.present(); if (i === -1) return Script.complete(); if (i === 1) linkText = (await askLink(linkText)) || linkText;
    }
  }
  const link = parseLink(linkText);
  const data = link ? Object.assign(await load(link), { link }) : { error: 'Open Scriptable and run Our days once to paste your link.' };
  const w = build(config.widgetFamily || 'medium', data);
  if (config.runningInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
}
await main();
