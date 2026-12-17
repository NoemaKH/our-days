// End-to-end cribbage in headless Chrome: this page is Ada, the script plays Ben through the API.
// Run: node scripts/e2e-crib.js   (SHOT=file.png STOPAT=... for a picture; WIDTH=390 by default)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import cp from 'node:child_process';
import { server } from './dev-server.js';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const page = fs.readFileSync(new URL('./e2e-crib.page.js', import.meta.url), 'utf8').replace(/\/\*STOP\*\//g, process.env.STOPAT || '');
const orig = server.listeners('request'); server.removeAllListeners('request');
server.on('request', (req, res) => {
  if (req.url === '/__axe.js' && process.env.AXE) { res.setHeader('Content-Type', 'text/javascript'); return res.end(fs.readFileSync(process.env.AXE)); }
  if (req.url === '/__steps.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(page); }
  if (req.url === '/__frame') { res.setHeader('Content-Type', 'text/html'); return res.end(`<!DOCTYPE html><body style="margin:0"><iframe src="/__test" style="width:${process.env.FRAME}px;height:${process.env.FRAMEH || 1800}px;border:0"></iframe></body>`); }
  if (req.url === '/__test') { const h = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').replace('</body>', (process.env.AXE ? '<script src="/__axe.js"></script>' : '') + '<script>addEventListener("load",()=>setTimeout(()=>{const s=document.createElement("script");s.src="/__steps.js";document.body.append(s)},300))</script></body>'); res.setHeader('Content-Type', 'text/html'); return res.end(h); }
  orig[0](req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'od-crib-'));
const out = await new Promise((resolve) => cp.execFile(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${prof}`, ...(process.env.CHROMEARGS ? process.env.CHROMEARGS.split(' ') : []), ...(process.env.DPR ? [`--force-device-scale-factor=${process.env.DPR}`] : []), `--window-size=${process.env.WIDTH || 390},${process.env.HEIGHT || 2400}`, `--virtual-time-budget=${process.env.BUDGET || 400000}`, ...(process.env.SHOT ? [`--screenshot=${process.env.SHOT}`] : ['--dump-dom']), `http://127.0.0.1:${server.address().port}/${process.env.FRAME ? '__frame' : '__test'}`], { maxBuffer: 1 << 26, timeout: 300000 }, (e, so) => resolve(so || '')));
server.close(); fs.rmSync(prof, { recursive: true, force: true });
if (process.env.SHOT) { console.log('screenshot: ' + process.env.SHOT); process.exit(0); }
const m = /<pre id="__r" hidden="">([\s\S]*?)<\/pre>/.exec(out);
if (!m) { console.log('NO REPORT: the page script failed or the budget ran out'); process.exit(2); }
const R = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
if (process.env.VERBOSE) console.log(JSON.stringify(R, null, 1));
const checks = [
  [R.barButtons === 8 && R.faceShown, 'the cube has a Play face, reached from the bar'],
  [R.board > 240 && R.pegsAtStart === 6 && /live or one move at a time/.test(R.intro || ''), 'the board draws its holes and four pegs (with glows) at the start, with a plain invitation'],
  [R.hand6 === 6 && R.opp6 === 6 && /Choose two cards for/.test(R.status1 || '') && R.cardArt, 'dealing gives you six illustrated cards, the other hand face down'],
  [/You cut the .+, Ben the .+ (you deal|Ben deals) first/.test(R.cut || ''), 'the first hand says who cut what and who deals'],
  [R.benSeesOwn, "each phone is sent only its own cards"],
  [R.btnOne === true && R.selTwo === 2 && R.btnTwo, 'choosing for the crib: two at most, and the button says what it will do'],
  [/turn|lead/i.test(R.afterDiscard || '') && R.starterShown && R.hand4 === 4, 'after both discard, the starter turns up and play begins'],
  [/Ben is at the table now/.test(R.pres1 || ''), "presence: Ben's moves show him at the table"],
  [R.adaPlays >= 1 && /^Play the /.test(R.selOne || ''), 'playing a card takes a tap to choose and a tap to play'],
  [!R.dimChecked || /past 31/.test(R.dimToast || ''), 'a card that would pass 31 is dimmed and explains itself'],
  [R.pileSeen >= 1 && /^\d+$/.test(R.countShown || ''), "Ben's card arrives on the table with the count"],
  [R.show === 3 && /(fifteen (two|four|six|eight)|is [a-z]+|Nineteen)/.test(R.recite || ''), 'the show counts three parts aloud, the traditional way'],
  [R.lit === -1 || R.lit >= 1, 'tapping a line of the count lights the cards it counts'],
  [R.logLines >= 8 && /played the/.test(R.logText || '') && /starter is/.test(R.logText || ''), 'the hand is kept move by move, for whoever was away'],
  [R.pegsDrawn >= 6 && R.scoreLine && R.scoreLine.includes(R.scores.split('-')[0]), 'pegs and the score line follow the points'],
  [R.tallyRows === 1, 'the scorecard keeps the hand'],
  [R.hand2 === 2 && R.dealerSwapped, 'the next hand is dealt and the deal passes'],
  [R.dotWhileAway, 'away from the face, the Play button wears a dot when it is your move'],
  [R.done && R.winnerPeg && /Final score 121 to \d+/.test(R.doneStatus || '') && /wins?!/.test(R.winLine || '') && R.gg, 'a game plays out to 121, says who won, and offers a good-game heartbeat'],
  [/^(1-0|0-1)$/.test(R.wins || '') && R.games === 1, 'the scorecard records the game'],
  [R.game2, 'play again: a new game, the record carried on, the loser deals'],
  [R.ovCards === 8 && /move|won|Cribbage/.test(R.ovPlay || ''), 'the overview shows eight faces with the game summarised'],
  [!(R.small || []).length, 'every game button is at least 44 px tall' + ((R.small || []).length ? ': ' + R.small.join(', ') : '')],
  [!process.env.AXE || (R.axePeg === '' && R.axeShow === ''), 'axe: no accessibility violations mid-play or at the show' + (process.env.AXE ? ' (' + R.axePeg + ' / ' + R.axeShow + ')' : ' (not run: set AXE)')],
  [/(Your deal next|Ben deals next)\./.test(R.showStatus || '') && (R.nextDealer === 'a' ? /^Your deal/.test(R.nextBtn || '') && /Your deal next/.test(R.showStatus) : /Ben deals next/.test(R.showStatus)), 'at the show, the next dealer is named, and asked on their phone'],
  [!R.since || /^Since you last looked.*Ben (played|says)/.test(R.since), "since you last looked: Ben's moves are listed above the table" + (R.since ? '' : ' (not reached this run)')],
  [/^skipped/.test(R.away || '') || (/While you were away, hand 2 was counted: /.test(R.away || '') && R.awayParts === 3 && R.awayGone), 'away while Ben dealt on: the count of the hand you missed waits for you, once'],
  [/Ben set game 2 aside at \d+ to \d+/.test(R.aside || '') && /Game 2: set aside by Ben/.test(R.asideCard || ''), 'a game Ben sets aside is told to Ada and noted in the scorecard'],
  [!R.fold || !process.env.FRAMEH || R.fold.hand <= R.fold.view - R.fold.bar, 'on a phone-height screen, your hand is above the bar without scrolling' + (R.fold ? ` (hand ends ${R.fold.hand}, view ${R.fold.view} less bar ${R.fold.bar}; play button ${R.fold.go}; ${R.fold.parts})` : '')],
  [!R.pageWide, 'no sideways scroll'], [!R.error, 'no script error' + (R.error ? ': ' + R.error : '')],
];
let f = 0; for (const [ok, label] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok) f++; }
process.exit(f ? 1 : 0);
