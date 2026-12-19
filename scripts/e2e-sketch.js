// End-to-end sketchbook in headless Chrome: this page is Ada, the script draws and posts as Ben through the API.
// Run: node scripts/e2e-sketch.js   (SHOT=file.png STOPAT=doodle|pets for a picture; FRAME=390 FRAMEH=844 for a phone)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import cp from 'node:child_process';
import { server, TEST_CSP } from './dev-server.js';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const page = fs.readFileSync(new URL('./e2e-sketch.page.js', import.meta.url), 'utf8').replace(/\/\*STOP\*\//g, process.env.STOPAT || '').replace(/\/\*FRAMEH\*\//g, process.env.FRAMEH || '');
const orig = server.listeners('request'); server.removeAllListeners('request');
server.on('request', (req, res) => {
  if (req.url === '/__axe.js' && process.env.AXE) { res.setHeader('Content-Type', 'text/javascript'); return res.end(fs.readFileSync(process.env.AXE)); }
  if (req.url === '/__boot.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('addEventListener("load",()=>setTimeout(()=>{const s=document.createElement("script");s.src="/__steps.js";document.body.append(s)},300))'); }
  if (req.url === '/__steps.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(page); }
  if (req.url === '/__frame') { res.setHeader('Content-Type', 'text/html'); return res.end(`<!DOCTYPE html><body style="margin:0"><iframe src="/__test" style="width:${process.env.FRAME}px;height:${process.env.FRAMEH || 1800}px;border:0"></iframe></body>`); }
  if (req.url === '/__test') { const h = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').replace('</body>', (process.env.AXE ? '<script src="/__axe.js"></script>' : '') + '<script src="/__boot.js"></script></body>'); res.setHeader('Content-Type', 'text/html'); res.setHeader('Content-Security-Policy', TEST_CSP); return res.end(h); }
  orig[0](req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'od-sketch-'));
const out = await new Promise((resolve) => cp.execFile(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${prof}`, ...(process.env.CHROMEARGS ? process.env.CHROMEARGS.split(' ') : []), ...(process.env.DPR ? [`--force-device-scale-factor=${process.env.DPR}`] : []), `--window-size=${process.env.WIDTH || 390},${process.env.HEIGHT || 2400}`, `--virtual-time-budget=${process.env.BUDGET || 400000}`, ...(process.env.SHOT ? [`--screenshot=${process.env.SHOT}`] : ['--dump-dom']), `http://127.0.0.1:${server.address().port}/${process.env.FRAME ? '__frame' : '__test'}`], { maxBuffer: 1 << 26, timeout: 300000 }, (e, so) => resolve(so || '')));
server.close(); fs.rmSync(prof, { recursive: true, force: true });
if (process.env.SHOT) { console.log('screenshot: ' + process.env.SHOT); process.exit(0); }
const m = /<pre id="__r" hidden="">([\s\S]*?)<\/pre>/.exec(out);
if (!m) { console.log('NO REPORT: the page script failed or the budget ran out'); process.exit(2); }
const R = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
if (process.env.VERBOSE) console.log(JSON.stringify(R, null, 1));
const checks = [
  [R.barButtons === 8 && !R.clipped.length, 'the bar has eight buttons, every label fits' + (R.clipped.length ? ': ' + R.clipped.join(', ') : '')],
  [R.faceShown && R.tabs === 'Doodle together|Pet love book', 'the Sketchbook face opens with two tabs'],
  [R.paperRatio > 1.3 && R.paperRatio < 1.36 && R.inks === 14 && R.nibs === 3, 'a 3:4 paper page, fourteen inks and three pens'],
  [R.ribbon && R.ribbon.fits && R.ribbon.order && R.ribbon.right && R.ribbon.left && R.ribbon.tap, 'all inks show at once in rainbow order; sliding either way picks and never turns the cube: ' + JSON.stringify(R.ribbon)],
  [R.myStroke && R.myStroke.who === 'a' && R.myStroke.pts.split(' ').length >= 5, 'a line drawn with a finger is saved to the shared page'],
  [R.benInk > 20, "Ben's line arrives on Ada's page by itself, without reloading" + ` (${R.benInk} inked pixels)`],
  [/Ben (drew here a moment ago|last drew here)/.test(R.who || ''), 'the page says when Ben last drew: ' + R.who],
  [R.offlineShown && R.offlineSent, 'a line drawn before the app closed is back on the page and sent'],
  [R.undoLeft === R.undoServer && R.undoServer >= 1, "undo takes back only your own last line"],
  [R.quickUndo && R.quickUndo.gone && R.quickUndo.next && R.quickUndo.shown === R.quickUndo.server, 'undo pressed while the line is still sending keeps it gone, and the next line still arrives: ' + JSON.stringify(R.quickUndo)],
  [R.printWait && R.printReady, 'Print waits until the photos and doodle pages are gathered'],
  [R.turned === 2 && /Page 2/.test(R.pageNo || '') && R.blank, 'turning the page keeps the old one and opens a blank page 2'],
  [R.benTurnSeen === 3, "when Ben turns the page, Ada's page turns too"],
  [R.dotDoodle, 'away from the face, the Sketch button wears a dot when Ben has drawn'],
  [R.myPet && R.myPetImg && R.capRow, "a photo picked from the phone is shrunk, saved, and taped into today's page"],
  [R.myPetSize && R.myPetSize.img < 1500000 && R.myPetSize.thumb < 200000, 'the photo is sent small: ' + JSON.stringify(R.myPetSize)],
  [R.caption === 'Pip, sun-drunk', 'a caption saves'],
  [R.dotPet && R.toastPet && /added today's pet photo/.test(R.toastPet), "Ben's photo arriving is told by a toast and a dot"],
  [R.theirPetImg && R.both, "Ben's photo appears beside Ada's, and both pets are celebrated"],
  [R.bookPage && /Day \d+/.test(R.bookPage), "an earlier day's photos are kept as a page of the book: " + R.bookPage],
  [R.lightbox, 'tapping a photo opens it larger, and Escape closes it'],
  [/^Today: draw .+, or anything at all\.$/.test(R.prompt || ''), 'the page offers a doodle prompt of the day: ' + R.prompt],
  [R.loveMine && /Ben lit up at doodle page 1/.test(R.loveToast || '') && R.stickers === 2, "a heart for the page, and Ben's sticker arrives with a word from him"],
  [R.pawBtn && R.pawSent, "Ben's empty polaroid offers a paw, and it is sent"],
  [R.reactMine && R.badgeOnMine && /Ben sent a paw for today's pet photo/.test(R.reactToast || ''), 'reactions on photos both ways: yours lands on his polaroid, his on yours, with a toast'],
  [/Ben sent you a paw/.test(R.pawToast || ''), "a paw from Ben is told: " + R.pawToast],
  [/2 days in a row/.test(R.streak || ''), 'the pet-day streak counts days with both pets: ' + R.streak],
  [R.soundSync, 'the sound switch here is the same one as on Play'],
  [R.keepDoods >= 1 && R.keepPets >= 1, 'the keepsake keeps the doodle pages and the pet photos'],
  [R.ovCards === 8 && /Page|pets/.test(R.ovSketch || ''), 'the overview shows eight faces, with the sketchbook summarised: ' + R.ovSketch],
  [!(R.small || []).length, 'every sketchbook button is at least 44 px tall' + ((R.small || []).length ? ': ' + R.small.join(', ') : '')],
  [!process.env.AXE || (R.axeDoodle === '' && R.axePets === ''), 'axe: no accessibility violations on either page' + (process.env.AXE ? ' (' + R.axeDoodle + ' / ' + R.axePets + ')' : ' (not run: set AXE)')],
  [!R.fold || !process.env.FRAMEH || R.fold.paper <= R.fold.view - R.fold.bar && (R.fold.view < 800 || R.fold.tools <= R.fold.view - R.fold.bar), 'on a phone-height screen, the whole paper (and on a 6.1-inch phone the pens too) is above the bar' + (R.fold ? ` (paper ends ${R.fold.paper}, view ${R.fold.view} less bar ${R.fold.bar}; tools end ${R.fold.tools})` : '')],
  [!R.pageWide, 'no sideways scroll'], [!R.error, 'no script error' + (R.error ? ': ' + R.error : '')],
];
let f = 0; for (const [ok, label] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok) f++; }
process.exit(f ? 1 : 0);
