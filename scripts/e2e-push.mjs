// Turn notices in a real Chrome: the opt-in card, the service worker, and a push delivered through DevTools.
// The push service itself is stood in for (headless Chrome has none). Run: node scripts/e2e-push.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import cp from 'node:child_process'; import crypto from 'node:crypto';
const { server } = await import('./dev-server.js'), P = await import('../lib/push.js'); const sent = []; P.post.send = async (s, b) => { sent.push(JSON.parse(b)); };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const origin = `http://127.0.0.1:${server.address().port}`;
const made = await (await fetch(origin + '/api/couple', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create', settings: { start: '2026-12-16', names: { a: 'Ada', b: 'Ben' }, dates: [] } }) })).json();
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'od-push-'));
const chrome = cp.spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--window-size=390,844', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((r) => { let b = ''; chrome.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) r(m[0]); }); });
const ws = new WebSocket(wsUrl); await new Promise((r) => (ws.onopen = r)); let n = 0; const waits = new Map(), evs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const w = waits.get(d.id); waits.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); } else evs.push(d); };
const cdp = (method, params = {}, sessionId) => new Promise((a, b) => { waits.set(++n, [a, b]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
try {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }), { sessionId: S } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Browser.grantPermissions', { origin, permissions: ['notifications'] }); for (const d of ['Page', 'Runtime', 'ServiceWorker']) await cdp(d + '.enable', {}, S);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, S);
  const p256dh = crypto.createECDH('prime256v1').generateKeys().toString('base64url');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{const mk=()=>({endpoint:'https://web.push.apple.com/ada',toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'${p256dh}',auth:'AAAAAAAAAAAAAAAAAAAAAA'}}},unsubscribe(){localStorage.removeItem('stubsub');return Promise.resolve(true)}});PushManager.prototype.subscribe=function(o){window.__sub=o;localStorage.setItem('stubsub','1');return Promise.resolve(mk())};PushManager.prototype.getSubscription=function(){return Promise.resolve(localStorage.getItem('stubsub')?mk():null)};localStorage.setItem('probe','1')}` }, S);
  const ev = async (e) => { const r = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }, S); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval'); return r.result.value; };
  const until = async (e, ms = 8000) => { for (let t = 0; t < ms; t += 100) { try { if (await ev(e)) return true; } catch {} await wait(100); } return false; };
  const go = async (u) => { await cdp('Page.navigate', { url: u }, S); await wait(800); };
  await go(origin + '/#me-a-' + made.code); await until(`!document.querySelector('#join').hidden`); await ev(`document.querySelector('#joinYes').click()`); await until(`!document.querySelector('#app').hidden`);
  await ev(`document.querySelector('#facebar [data-go="play"]').click()`);
  ok(await until(`!document.querySelector('#cbTell').hidden && !document.querySelector('#cbTellOn').hidden`), 'the Play face offers turn notices: ' + (await ev(`document.querySelector('#cbTellText').textContent`)));
  ok(!(await ev(`navigator.serviceWorker.getRegistration('/').then(r=>!!r)`)), 'nothing is installed before she asks');
  if (process.env.SHOT) { await ev(`document.querySelector('#cbTell').scrollIntoView({block:'center'})`); await wait(700); fs.writeFileSync(process.env.SHOT, Buffer.from((await cdp('Page.captureScreenshot', {}, S)).data, 'base64')); }
  await ev(`document.querySelector('#cbTellOn').click()`);
  ok(await until(`!document.querySelector('#cbTellOff').hidden`), 'one tap turns them on: ' + (await ev(`document.querySelector('#cbTellText').textContent`)));
  ok(await ev(`window.__sub.userVisibleOnly===true && window.__sub.applicationServerKey.length===65`), 'it subscribes with the server key, visible notices only');
  await wait(900); // let the cube finish turning before measuring
  ok((await ev(`[...document.querySelectorAll('#cbTell button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).length`)) === 0, 'its buttons are at least 44 px tall');
  await ev(`document.querySelector('#cbTellTest').click()`); await wait(500); ok(sent.length === 1 && /notices are on/.test(sent[0].title), 'Send a test reaches the server');
  const reg = evs.filter((e) => e.method === 'ServiceWorker.workerRegistrationUpdated').flatMap((e) => e.params.registrations).pop();
  await ev(`document.querySelector('#facebar [data-go="day"]').click()`); await wait(900);
  const notes = `navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(a=>a.map(x=>x.title+' / '+x.body+' / '+x.tag))`;
  await cdp('ServiceWorker.deliverPushMessage', { origin, registrationId: reg.registrationId, data: JSON.stringify({ title: 'Your turn in cribbage', body: 'Ben played 7♣. The count is 22.' }) }, S); await wait(700);
  let got = await ev(notes); ok(got.length === 1 && got[0] === 'Your turn in cribbage / Ben played 7♣. The count is 22. / cribbage', 'a push shows as a notice: ' + got.join());
  await cdp('ServiceWorker.deliverPushMessage', { origin, registrationId: reg.registrationId, data: 'not json' }, S); await wait(700);
  got = await ev(notes); ok(got.length === 1 && /^Our days/.test(got[0]), 'the next one replaces it, and even a garbled push shows something: ' + got.join());
  await ev(`navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{go:'play'}}))`); ok(await until(`!document.querySelector('#face-play').hidden`), 'tapping the notice turns to the table');
  ok(await until(`navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(a=>a.length===0)`), 'opening the table clears the notice');
  await go(origin + '/'); await until(`!document.querySelector('#app').hidden`); await ev(`document.querySelector('#facebar [data-go="play"]').click()`); ok(await until(`!document.querySelector('#cbTellOff').hidden`), 'after a reload it is still on');
  await ev(`document.querySelector('#cbTellOff').click()`); ok(await until(`!document.querySelector('#cbTellOn').hidden && !document.querySelector('#cbTellOn').disabled && !localStorage.getItem('stubsub')`), 'Turn off unsubscribes and offers it again');
  ok((await (await fetch(origin + '/api/couple', { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': made.code }, body: JSON.stringify({ action: 'pushtest', who: 'a', endpoint: 'https://web.push.apple.com/ada' }) })).status) === 404, 'and the server has forgotten the phone');
  // the day's question has its own switch
  await wait(900);
  await ev(`document.querySelector('#facebar [data-go="day"]').click()`); await wait(900); sent.length = 0;
  ok(await until(`!document.querySelector('#askTellOn').hidden && /Tell me when Ben answers/.test(document.querySelector('#askTellOn').textContent)`), 'the Day page offers a notice when Ben answers'); ok(await ev(`!document.querySelector('#face-day').hidden`), '(and the Day page is the one showing)');
  await ev(`document.querySelector('#askTellOn').click()`); ok(await until(`!document.querySelector('#askTellOff').hidden`), 'one tap turns it on');
  if (process.env.SHOT2) { await ev(`document.querySelector('#askDay').scrollIntoView({block:'center'})`); await wait(300); fs.writeFileSync(process.env.SHOT2, Buffer.from((await cdp('Page.captureScreenshot', {}, S)).data, 'base64')); }
  await ev(`document.querySelector('#askTellTest').click()`); await wait(500); ok(sent.length === 1 && sent[0].tag === 'question', 'its test is the question kind');
  const api = (b) => fetch(origin + '/api/couple', { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': made.code }, body: JSON.stringify(b) });
  const q = await ev(`document.querySelector('#askDayQ').textContent`), day = await ev(`(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})()`);
  sent.length = 0; await api({ action: 'answer', day, who: 'b', q, text: 'Yes.' }); ok(sent.length === 1 && /^Ben answered/.test(sent[0].title), "Ben's answer reaches Ada's phone");
  await ev(`document.querySelector('#facebar [data-go="play"]').click()`); await wait(900); ok(await until(`!document.querySelector('#cbTellOn').hidden`), 'turn notices stay off: the two are separate');
  await cdp('ServiceWorker.deliverPushMessage', { origin, registrationId: evs.filter((e) => e.method === 'ServiceWorker.workerRegistrationUpdated').flatMap((e) => e.params.registrations).filter((x) => !x.isDeleted).pop().registrationId, data: JSON.stringify(sent[0]) }, S); await wait(700);
  got = await ev(notes); ok(got.length === 1 && /^Ben answered today's question .* question$/.test(got[0]), 'it shows as its own notice: ' + got.join());
  await ev(`navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{go:'day'}}))`); ok(await until(`!document.querySelector('#face-day').hidden`), 'tapping it opens the Day page');
  ok(await until(`navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(a=>a.length===0)`), 'which clears it');
  // Ada answers: told when she shares, not while she types
  await api({ action: 'push', who: 'b', sub: { endpoint: 'https://web.push.apple.com/ben', keys: { p256dh, auth: 'AAAAAAAAAAAAAAAAAAAAAA' } }, turns: false, asks: true }); sent.length = 0;
  await ev(`{const n=document.querySelector('#askIn');n.focus();n.value='Tea with you';n.dispatchEvent(new Event('input',{bubbles:true}));n.blur()}`); await wait(1500); const mid = sent.length;
  await ev(`document.querySelector('#askShare').click()`); await wait(700); ok(mid === 0 && sent.length === 1 && /^Ada answered/.test(sent[0].title), 'Ada is still writing: nothing. She shares it: Ben is told once');
  await ev(`document.querySelector('#askTellOff').click()`); ok(await until(`!document.querySelector('#askTellOn').hidden && !localStorage.getItem('stubsub')`), 'Turn off, with no other kind on, signs the phone off');
  // an iPhone in plain Safari has no PushManager: say how to get there
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `delete window.PushManager;Object.defineProperty(navigator,'userAgent',{value:'iPhone'})` }, S);
  await go(origin + '/?2'); await until(`!document.querySelector('#app').hidden`); await ev(`document.querySelector('#facebar [data-go="play"]').click()`);
  ok(await until(`/Home Screen app/.test(document.querySelector('#cbTellText').textContent) && document.querySelector('#cbTellOn').hidden`), 'in plain Safari on an iPhone it explains the Home Screen step instead of a button that would fail');
} catch (e) { ok(false, 'no script error: ' + e.stack); }
chrome.kill(); server.close(); await wait(500); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
