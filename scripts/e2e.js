// End-to-end check in headless Chrome against the local server: setup, partner line,
// wrong-direction refusal, completing the X, reflections, and content cards.
// Run: node scripts/e2e.js   (needs Google Chrome; macOS path by default, or $CHROME)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import cp from 'node:child_process';
import { server } from './dev-server.js';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const steps = `(async()=>{const R={};const $=s=>document.querySelector(s);const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
const n=new Date(),tk=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');
R.setupShown=!$('#setup').hidden;
$('#nA').value='Ada';$('#nB').value='Ben';$('#start').value=tk;$('#anni').value=tk;const b5=new Date(n.getFullYear(),n.getMonth(),n.getDate()+5);$('#bdB').value=b5.getFullYear()+'-'+String(b5.getMonth()+1).padStart(2,'0')+'-'+String(b5.getDate()).padStart(2,'0');
$('#setupForm').requestSubmit();for(let i=0;i<40&&$('#invite').hidden;i++)await wait(100);
R.invite=$('#invLink').value.replace(location.origin,'');const code=R.invite.replace('/#join-','');
await fetch('/api/couple',{method:'POST',headers:{'content-type':'application/json','x-couple':code},body:JSON.stringify({action:'mark',day:tk,who:'b',dir:'a',path:'10,10 50,50 90,90',note:'from ben'})});
$('#invDone').click();for(let i=0;i<40&&$('#app').hidden;i++)await wait(100);
R.banner=$('#banner').hidden?'':$('#banner').textContent;R.dayline=$('#dayline').textContent;R.veiled=$('#quote').textContent;
$('#open').click();await wait(50);R.quote=$('#quote').textContent;R.cite=$('#cite').textContent;R.theme=$('#theme').textContent;R.basis=$('#basis').textContent.slice(0,60);R.media=$('#mtitle').textContent+' | '+$('#mlink').href;
R.lockedNote=$('#theirs').textContent;R.hint0=$('#hint').textContent;
const pad=$('#pad');const stroke=(x0,y0,x1,y1)=>{const r=pad.getBoundingClientRect();const P=t=>({clientX:r.left+r.width*(x0+(x1-x0)*t)/100,clientY:r.top+r.height*(y0+(y1-y0)*t)/100,pointerId:1,bubbles:true});pad.dispatchEvent(new PointerEvent('pointerdown',P(0)));for(let i=1;i<=12;i++)pad.dispatchEvent(new PointerEvent('pointermove',P(i/12)));pad.dispatchEvent(new PointerEvent('pointerup',P(1)));};
stroke(10,10,90,90);await wait(400);R.wrongDir=$('#hint').textContent;
stroke(90,10,10,90);await wait(400);R.toast=$('#toast').textContent;R.both=!!document.querySelector('.day.today.both');R.hint1=$('#hint').textContent;R.theirNote=$('#theirs').textContent;
$('#note').value='from ada';$('#note').dispatchEvent(new Event('blur'));await wait(600);
const st=await (await fetch('/api/couple',{headers:{'x-couple':code}})).json();R.server=st.marks.map(m=>m.who+':'+m.dir+':'+m.note).sort().join(' / ');
R.progress=$('#progt').textContent;R.stats=[$('#sTog').textContent,$('#sStreak').textContent,$('#sLeft').textContent].join(',');
R.nextBefore=$('#next').textContent;
location.hash='#join-'+code;await wait(900);R.ownInviteToast=$('#toast').textContent;R.whoAfterOwnInvite=JSON.parse(localStorage.getItem('ourdays.couple')).who;R.nextAfter=$('#next').textContent;R.joinShown=!$('#join').hidden;
$('#whoB').checked=true;$('#whoB').dispatchEvent(new Event('change'));await wait(600);R.nextAsB=$('#next').textContent;
$('#whoA').checked=true;$('#whoA').dispatchEvent(new Event('change'));await wait(600);R.whoBack=JSON.parse(localStorage.getItem('ourdays.couple')).who;
R.pageWide=document.documentElement.scrollWidth>document.documentElement.clientWidth;R.vw=innerWidth;
}catch(e){R.error=String(e&&e.stack||e)}
const p=document.createElement('pre');p.id='__r';p.hidden=true;p.textContent=JSON.stringify(R);document.body.append(p);if(parent!==window)parent.postMessage(JSON.stringify(R),'*');})();`;
const origListeners = server.listeners('request');
server.removeAllListeners('request');
server.on('request', (req, res) => {
  if (req.url === '/__steps.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(steps); }
  if (req.url === '/__frame') { res.setHeader('Content-Type', 'text/html'); return res.end(`<!DOCTYPE html><body style="margin:0"><iframe src="/__test" style="width:${process.env.FRAME}px;height:1800px;border:0"></iframe><script>addEventListener('message',e=>{const p=document.createElement('pre');p.id='__r';p.hidden=true;p.textContent=e.data;document.body.append(p)})</script></body>`); }
  if (req.url === '/__test') { const h = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').replace('</body>', '<script>window.addEventListener("load",()=>setTimeout(()=>{const s=document.createElement("script");s.src="/__steps.js";document.body.append(s)},300))</script></body>'); res.setHeader('Content-Type', 'text/html'); return res.end(h); }
  origListeners[0](req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${process.env.FRAME ? '__frame' : '__test'}`;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'od-e2e-'));
const width = +(process.env.WIDTH || 390);
const out = await new Promise((resolve) => cp.execFile(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${prof}`, `--window-size=${width},1800`, '--virtual-time-budget=20000', '--dump-dom', url], { maxBuffer: 1 << 26, timeout: 120000 }, (e, so) => resolve(so || '')));
server.close(); fs.rmSync(prof, { recursive: true, force: true });
const m = /<pre id="__r" hidden="">([\s\S]*?)<\/pre>/.exec(out);
if (!m) { console.log('NO REPORT: the page script failed or the budget ran out'); process.exit(2); }
const R = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
console.log(JSON.stringify(R, null, 1));
const checks = [
  [R.setupShown, 'setup shows on first visit'], [/^\/#join-[A-Za-z0-9_-]{32}$/.test(R.invite || ''), 'invite link made'],
  [/anniversary/i.test(R.banner || ''), 'anniversary banner on a special day'], [/Day 1/.test(R.dayline || ''), 'header says Day 1'],
  [/waiting/.test(R.veiled || ''), 'quote veiled until opened'], [R.quote && R.quote.length > 10 && R.cite, 'quote and citation shown'],
  [/opens when you draw/.test(R.lockedNote || ''), 'their reflection locked before drawing'], [/They drew that way/.test(R.wrongDir || ''), 'same-direction stroke refused'],
  [/made an X/.test(R.toast || ''), 'completing the X celebrates'], [R.both, 'calendar cell shows both lines'], [/from ben/.test(R.theirNote || ''), 'their reflection unlocks after drawing'],
  [R.server === 'a:b:from ada / b:a:from ben', 'server has both lines and both reflections'], [/5 days until Ben's birthday/.test(R.nextBefore || ''), "countdown names Ben's birthday on Ada's phone"],
  [R.whoAfterOwnInvite === 'a' && !R.joinShown && /stays yours/.test(R.ownInviteToast || ''), 'opening your own invite keeps this phone yours'],
  [/Ben's birthday/.test(R.nextAfter || ''), 'countdown unchanged after opening own invite'],
  [/your birthday/.test(R.nextAsB || '') && R.whoBack === 'a', 'phone-owner switch works both ways'],
  [!R.pageWide, 'no sideways scroll'], [!R.error, 'no script error']
];
let f = 0; for (const [ok, label] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok) f++; }
process.exit(f ? 1 : 0);
