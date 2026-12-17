// Runs public/widget/our-days.js against the local dev server with stand-ins for Scriptable's APIs,
// and checks what each widget size would show and draw. Run: node scripts/test-widget.mjs
// The stand-ins record calls; they do not prove Scriptable's own rendering (check that on a phone).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { server } from './dev-server.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const src0 = fs.readFileSync(path.join(here, '..', 'public', 'widget', 'our-days.js'), 'utf8');
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const files = new Map(), keychain = new Map();
function mocks(o) {
  const texts = [], strokes = [], fills = [], ops = [], fams = {}; let widget = null;
  const node = () => ({ items: [], addText(t) { texts.push(String(t)); const x = { t, centerAlignText() {} }; this.items.push(x); return x; }, addStack() { const s = node(); this.items.push(s); return s; }, addImage(i) { const x = { i }; this.items.push(x); return x; }, addSpacer() {}, layoutHorizontally() {}, layoutVertically() {}, bottomAlignContent() {}, topAlignContent() {}, centerAlignContent() {}, setPadding() {} });
  class ListWidget { constructor() { Object.assign(this, node()); widget = this; } presentMedium() { return Promise.resolve(); } }
  class Request { constructor(u) { this.url = u; this.headers = {}; }
    async _get() { const r = await fetch(this.url, { headers: this.headers }); this.response = { statusCode: r.status }; return r; }
    async loadJSON() { return (await this._get()).json(); } async loadString() { return (await this._get()).text(); } }
  // records what is drawn; PREVIEW=dir also writes each image as an SVG to look at
  class DrawContext {
    constructor() { this.cur = null; this.col = null; this.fill = null; this.w = 0; this.ops = []; ops.push(this.ops); }
    addPath(p) { this.cur = p; } setStrokeColor(c) { this.col = c.hex; this.ca = c.a; } setLineWidth(w) { this.w = w; }
    strokePath() { strokes.push({ col: this.col, w: this.w, pts: this.cur.pts }); this.ops.push(['stroke', this.cur.d(), this.col, this.ca, this.w]); }
    fillPath() { this.ops.push(['fillp', this.cur.d(), this.fill, this.fa]); }
    setFillColor(c) { this.fill = c.hex; this.fa = c.a; } fillRect(r) { this.ops.push(['rect', r, this.fill, this.fa]); }
    fillEllipse(r) { fills.push({ col: this.fill, a: this.fa, r }); this.ops.push(['ell', r, this.fill, this.fa]); }
    setFont(f) { this.font = f; } setTextColor(c) { this.tc = c.hex; } drawText(t, pt) { texts.push(String(t)); this.ops.push(['text', t, pt, this.tc, this.font]); }
    getImage() { return { img: true, size: this.size, ops: this.ops }; }
  }
  class Path { constructor() { this.seg = []; } addLines(p) { this.pts = p; this.seg.push('M' + p.map((q) => `${q.x} ${q.y}`).join('L')); } move(q) { this.seg.push(`M${q.x} ${q.y}`); }
    addCurve(q, c1, c2) { this.seg.push(`C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${q.x} ${q.y}`); } closeSubpath() { this.seg.push('Z'); } d() { return this.seg.join(''); } }
  const g = {
    ListWidget, Request, DrawContext, Path,
    Size: class { constructor(w, h) { this.w = w; this.h = h; } }, Point: class { constructor(x, y) { this.x = x; this.y = y; } }, Rect: class { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } },
    Color: class { constructor(h, a) { this.hex = h; this.a = a == null ? 1 : a; } }, LinearGradient: class {},
    Font: Object.assign(class { constructor(n, s) { this.n = n; this.s = s; } }, { boldSystemFont: (s) => ({ s }), semiboldSystemFont: (s) => ({ s }), mediumSystemFont: (s) => ({ s }), systemFont: (s) => ({ s }) }),
    FileManager: { local: () => ({ joinPath: (a, b) => a + '/' + b, cacheDirectory: () => '/cache', fileExists: (p) => files.has(p), readString: (p) => files.get(p), writeString: (p, v) => files.set(p, v) }) },
    Keychain: { contains: (k) => keychain.has(k), get: (k) => keychain.get(k), set: (k, v) => keychain.set(k, v) },
    Alert: class { addTextField() {} addAction() {} addCancelAction() {} present() { throw new Error('no alerts in a widget run'); } },
    Script: { setWidget: (w) => { fams.set = w; }, complete() {} },
    args: { widgetParameter: o.param || null }, config: { runsInApp: false, runningInWidget: true, widgetFamily: o.family },
  };
  return { g, out: () => ({ texts, strokes, fills, ops, widget, set: fams.set }) };
}
async function run(o) {
  const { g, out } = mocks(o);
  const src = src0.replace(/const SITE = '[^']*';/, `const SITE = '${o.site || BASE}';`);
  const fn = new (Object.getPrototypeOf(async () => {}).constructor)(...Object.keys(g), src);
  await fn(...Object.values(g));
  return out();
}

const pad2 = (n) => String(n).padStart(2, '0'), key = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 4), tk = key(now);
const cr = await (await fetch(`${BASE}/api/couple`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create', settings: { start: key(start), names: { a: 'Ada', b: 'Ben' }, dates: [] } }) })).json();
const code = cr.code; ok(/^[A-Za-z0-9_-]{32}$/.test(code || ''), 'test calendar created on the local server');
const post = (b) => fetch(`${BASE}/api/couple`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': code }, body: JSON.stringify(b) });
global.window = {}; await import('../public/days.js'); const D = global.window.OUR_DAYS.days;

let r = await run({ family: 'medium' });
ok(r.texts.some((t) => /run Our days once/.test(t)) && r.strokes.length === 0, 'no link: says how to set it up, draws nothing');

r = await run({ family: 'medium', param: `${BASE}/#me-a-short` });
ok(r.texts.some((t) => /run Our days once/.test(t)), 'a malformed link is refused, not half-used');

keychain.set('ourdays.link', `${BASE}/#me-a-${code}`);
await post({ action: 'mark', day: tk, who: 'b', dir: 'b', path: '88,12 50,50 12,88', note: '' });
r = await run({ family: 'medium' });
const gold = r.strokes.filter((s) => s.col === '#F2DE9E'), blue = r.strokes.filter((s) => s.col === '#A9C3EA');
ok(r.texts.includes('Day 5') && r.texts.includes(D[4].q.t) && r.texts.includes(`— ${D[4].q.a}`), "medium: day 5 of 99 with that day's quote and author");
ok(r.texts.includes('Ben drew a half. Yours makes the X.') && gold.length === 1 && blue.length === 0, "Ada's phone: Ben's half drawn in gold, hers still to come");
ok(gold[0] && gold[0].pts.length === 3 && Math.abs(gold[0].pts[1].x - 100) < 1, "Ben's stroke is drawn from his own points, scaled to the image");
ok(r.widget.url && r.widget.refreshAfterDate instanceof Date, 'tapping opens the app; a refresh is requested');

await post({ action: 'mark', day: tk, who: 'a', dir: 'a', path: '12,12 88,88', note: '' });
r = await run({ family: 'small' });
ok(r.texts.includes('Crossed off together.') && r.strokes.filter((s) => s.col === '#A9C3EA' || s.col === '#F2DE9E').length === 2, 'small: both halves drawn, "Crossed off together."');

keychain.set('ourdays.link', `${BASE}/#me-b-${code}`);
r = await run({ family: 'large' });
const pr = r.texts.find((t) => t === D[4].p.text.replace(/\{them\}/g, 'Ada'));
ok(!!pr && !r.texts.some((t) => t.includes('{them}')), "large on Ben's phone: the day's prompt names Ada");

// a game where it's Ben's move (both still to discard): his widget says so; nothing is added once he has moved
await post({ action: 'game', who: 'a', v: 0, move: { type: 'new' } });
r = await run({ family: 'small' });
ok(r.texts.some((t) => /Crossed off together\. Your move in cribbage\./.test(t)), "a cribbage move waiting: Ben's widget adds a line");
{ const g = await (await fetch(`${BASE}/api/couple`, { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': 'b' } })).json();
  await post({ action: 'game', who: 'b', v: g.v, move: { type: 'discard', cards: g.game.hands.b.slice(0, 2) } }); }
r = await run({ family: 'small' });
ok(r.texts.includes('Crossed off together.'), 'after his move, the line goes away');

for (const f of ['accessoryRectangular', 'accessoryInline', 'accessoryCircular']) {
  r = await run({ family: f });
  ok(r.texts.some((t) => /Day 5|^5$/.test(t)), `Lock Screen ${f}: shows the day`);
}

r = await run({ family: 'medium', site: 'http://127.0.0.1:9' });
ok(r.texts.includes('Day 5') && r.texts.some((t) => /Offline/.test(t)), 'server unreachable: shows the last look, marked offline');

keychain.set('ourdays.link', `${BASE}/#me-a-${'x'.repeat(32)}`); files.clear();
r = await run({ family: 'medium' });
ok(r.texts.some((t) => /wasn't found/.test(t)), 'unknown calendar: says so plainly');

// ---------- the cribbage board layout (Parameter: cribbage) ----------
const toSVG = (img) => { const S = img.size; let h = `<svg xmlns="http://www.w3.org/2000/svg" width="${S.w}" height="${S.h}" viewBox="0 0 ${S.w} ${S.h}">`;
  for (const o of img.ops) {
    if (o[0] === 'rect') h += `<rect x="${o[1].x}" y="${o[1].y}" width="${o[1].w}" height="${o[1].h}" fill="${o[2]}" fill-opacity="${o[3]}"/>`;
    else if (o[0] === 'ell') h += `<ellipse cx="${o[1].x + o[1].w / 2}" cy="${o[1].y + o[1].h / 2}" rx="${o[1].w / 2}" ry="${o[1].h / 2}" fill="${o[2]}" fill-opacity="${o[3]}"/>`;
    else if (o[0] === 'fillp') h += `<path d="${o[1]}" fill="${o[2]}" fill-opacity="${o[3]}"/>`;
    else if (o[0] === 'stroke') h += `<path d="${o[1]}" fill="none" stroke="${o[2]}" stroke-opacity="${o[3]}" stroke-width="${o[4]}" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (o[0] === 'text') h += `<text x="${o[2].x}" y="${o[2].y + o[4].s}" fill="${o[3]}" font-size="${o[4].s}" font-family="system-ui" font-weight="700">${o[1]}</text>`;
  }
  return h + '</svg>'; };
const preview = (r, name) => { if (!process.env.PREVIEW) return; const im = r.ops.find((x) => x.length > 100); if (!im) return; fs.writeFileSync(path.join(process.env.PREVIEW, name + '.svg'), toSVG({ size: { w: Math.sqrt(im.find((o) => o[0] === 'rect')[1].w ** 2), h: im.find((o) => o[0] === 'rect')[1].h }, ops: im })); };
{
  const ada = `${BASE}/#me-a-${code}`;
  keychain.set('ourdays.link', ada); files.clear();
  const g = await (await fetch(`${BASE}/api/couple`, { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': 'a' } })).json();
  r = await run({ family: 'medium', param: 'cribbage' });
  preview(r, 'board-medium-ada');
  ok(r.widget.url === `${BASE}/#play`, 'board: tapping opens straight onto the Play face');
  ok(r.texts.includes('Cribbage') && r.texts.includes(`You ${g.game.pegs.a[0]} · Ben ${g.game.pegs.b[0]}`), 'board: the score, as the table has it');
  ok(r.texts.includes('Your move: two cards for the crib.'), "board on Ada's phone: her discard is still to make, and it says so");
  const front = (hex) => r.fills.filter((f) => f.col === hex && f.a === 1);
  ok(front('#A9C3EA').length === 1 && front('#F2DE9E').length === 1, 'board: one front peg each, in your colour and theirs');
  ok(r.texts.includes('You') && r.texts.includes('Ben'), 'board: each lane is labelled');
  { const sz = r.ops.map((o) => o.find((x) => x[0] === 'rect')).filter(Boolean).map((x) => x[1].w); ok(sz.length && Math.max(...sz) <= 160, `board: drawn at the size it shows (${sz.join(', ')} pt), as iPhone refuses widget images much larger than the widget`); }
  keychain.set('ourdays.link', `${BASE}/#me-b-${code}`);
  r = await run({ family: 'small', param: 'cribbage' });
  preview(r, 'board-small-ben');
  ok(r.texts.includes('Waiting for Ada to choose for the crib.'), "board on Ben's phone: he has discarded, so he waits for Ada");
  r = await run({ family: 'accessoryInline', param: 'cribbage' });
  ok(r.texts.some((t) => /^Cribbage · Waiting for Ada/.test(t)), 'board on the Lock Screen: one line, whose move');
  r = await run({ family: 'large', param: `cribbage ${ada}` });
  preview(r, 'board-large-ada');
  ok(r.texts.includes('Your move: two cards for the crib.'), 'a link in the parameter beside "cribbage" still picks the phone');
}

server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
