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
  const texts = [], strokes = [], fams = {}; let widget = null;
  const node = () => ({ items: [], addText(t) { texts.push(String(t)); const x = { t, centerAlignText() {} }; this.items.push(x); return x; }, addStack() { const s = node(); this.items.push(s); return s; }, addImage(i) { const x = { i }; this.items.push(x); return x; }, addSpacer() {}, layoutHorizontally() {}, layoutVertically() {}, bottomAlignContent() {}, topAlignContent() {}, setPadding() {} });
  class ListWidget { constructor() { Object.assign(this, node()); widget = this; } presentMedium() { return Promise.resolve(); } }
  class Request { constructor(u) { this.url = u; this.headers = {}; }
    async _get() { const r = await fetch(this.url, { headers: this.headers }); this.response = { statusCode: r.status }; return r; }
    async loadJSON() { return (await this._get()).json(); } async loadString() { return (await this._get()).text(); } }
  class DrawContext { constructor() { this.cur = null; this.col = null; this.w = 0; } addPath(p) { this.cur = p; } setStrokeColor(c) { this.col = c.hex; } setLineWidth(w) { this.w = w; } strokePath() { strokes.push({ col: this.col, w: this.w, pts: this.cur.pts }); } setFillColor() {} fillEllipse() {} getImage() { return { img: true }; } }
  class Path { addLines(p) { this.pts = p; } }
  const g = {
    ListWidget, Request, DrawContext, Path,
    Size: class { constructor(w, h) { this.w = w; this.h = h; } }, Point: class { constructor(x, y) { this.x = x; this.y = y; } }, Rect: class {},
    Color: class { constructor(h) { this.hex = h; } }, LinearGradient: class {},
    Font: Object.assign(class { constructor(n, s) { this.n = n; this.s = s; } }, { boldSystemFont: (s) => ({ s }), mediumSystemFont: (s) => ({ s }), systemFont: (s) => ({ s }) }),
    FileManager: { local: () => ({ joinPath: (a, b) => a + '/' + b, cacheDirectory: () => '/cache', fileExists: (p) => files.has(p), readString: (p) => files.get(p), writeString: (p, v) => files.set(p, v) }) },
    Keychain: { contains: (k) => keychain.has(k), get: (k) => keychain.get(k), set: (k, v) => keychain.set(k, v) },
    Alert: class { addTextField() {} addAction() {} addCancelAction() {} present() { throw new Error('no alerts in a widget run'); } },
    Script: { setWidget: (w) => { fams.set = w; }, complete() {} },
    args: { widgetParameter: o.param || null }, config: { runsInApp: false, runningInWidget: true, widgetFamily: o.family },
  };
  return { g, out: () => ({ texts, strokes, widget, set: fams.set }) };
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

server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
