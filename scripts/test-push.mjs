// Turn notices: who is told, when, and in what words. The sender is replaced, so nothing leaves this machine.
import crypto from 'node:crypto';
import webpush from 'web-push';
const { server } = await import('./dev-server.js'); const P = await import('../lib/push.js'); const C = await import('../public/crib.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/api/couple`;
const call = async (body, code, h = {}) => { const r = await fetch(base, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(code ? { 'x-couple': code } : {}), ...h }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json() }; };
const sent = []; let fate = {}; P.post.send = async (s, body, opts) => { if (fate[s.endpoint]) throw Object.assign(new Error('x'), { statusCode: fate[s.endpoint] }); sent.push({ to: s.endpoint, ...JSON.parse(body), opts }); };
const phone = (n) => { const e = crypto.createECDH('prime256v1'); return { endpoint: 'https://web.push.apple.com/' + n, keys: { p256dh: e.generateKeys().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; };
const create = async () => (await call({ action: 'create', settings: { start: '2026-12-16', names: { a: 'Ada', b: 'Ben' }, dates: [] } })).j.code;
const code = await create(), other = await create(), A1 = phone('ada'), B1 = phone('ben'), B2 = phone('ben2');

const keys = await P.pushKeys(), kr = (await call(null, code, { 'x-part': 'push' })).j;
ok(kr.key === keys.publicKey && Object.keys(kr).length === 1 && keys.privateKey && (await P.pushKeys()) === keys, 'the phone is given the public key only');
for (const [e, why] of [['http://web.push.apple.com/x', 'plain http'], ['https://169.254.169.254/x', 'an internal address'], ['https://web.push.apple.com.evil.test/x', 'a look-alike host'], ['https://u:p@web.push.apple.com/x', 'a login in the address'], ['https://web.push.apple.com:8443/x', 'another port']])
  ok((await call({ action: 'push', who: 'a', sub: { ...A1, endpoint: e } }, code)).status === 400, 'refused as a push address: ' + why);
ok((await call({ action: 'push', who: 'a', sub: { ...A1, keys: { p256dh: 'abc', auth: 'abc' } } }, code)).status === 400, 'bad keys are refused');
ok((await call({ action: 'push', who: 'b', sub: B1 }, 'z'.repeat(32))).status === 404, 'a wrong code cannot sign a phone up');
for (const [w, s] of [['a', A1], ['b', B1]]) ok((await call({ action: 'push', who: w, sub: s }, code)).status === 200, `${w === 'a' ? 'Ada' : 'Ben'}'s phone signs up`);
ok((await call({ action: 'pushtest', who: 'a', endpoint: A1.endpoint }, code)).status === 200 && sent.length === 1 && sent[0].to === A1.endpoint, 'a test goes to that phone alone');
ok((await call({ action: 'pushtest', who: 'a', endpoint: A1.endpoint }, other)).status === 404 && sent.length === 1, "another calendar can't reach it");
{ const d = webpush.generateRequestDetails(A1, '{"t":1}', sent[0].opts); ok(d.headers.Authorization && d.headers.Topic === 'cribbage' && d.headers.Urgency === 'high' && !d.body.includes('"t"'), 'the real library accepts the options and encrypts the message'); }

sent.length = 0; const game = async (w) => (await call(null, code, { 'x-part': 'game', 'x-who': w })).j, leave = (w) => call({ action: 'leave', who: w }, code);
const peek = async (w) => { const g = await game(w); await leave(w); return g; };
let v = 0; const play = async (w, move) => { const r = await call({ action: 'game', who: w, v, move }, code); if (r.j.v) v = r.j.v; return r; };
await play('a', { type: 'new' });
ok(sent.length === 1 && sent[0].to === B1.endpoint && /^Ada dealt hand 1\. Choose your two\.$/.test(sent[0].body), 'a new deal tells Ben: ' + (sent[0] || {}).body);
let ga = await peek('a'); await play('a', { type: 'discard', cards: ga.game.hands.a.slice(0, 2) });
ok(sent.length === 1, 'and Ada choosing for the crib does not tell him twice');
let gb = await peek('b'); await leave('a'); await play('b', { type: 'discard', cards: gb.game.hands.b.slice(0, 2) });
{ const g = await peek('a'), led = g.game.peg.turn === 'a'; ok(sent.length === (led ? 2 : 1) && (!led || /^The cut card is .+\. You lead\.$/.test(sent[1].body)), 'the cut tells Ada only if she leads' + (led ? ': ' + sent[1].body : ' (Ben leads here)')); }
// play several games out with both away, checking every move against whose turn it then is
const told = new Set(); let right = 0, wrong = [], bodies = new Set(), titles = new Set();
for (let i = 0; i < 1500; i++) {
  const g = (await peek('a')).game, full = { a: g, b: (await peek('b')).game }; v = (await peek('a')).v; sent.length = 0;
  const n = C.needs(g); let w, move;
  if (g.phase === 'done') { if (g.n >= 3) break; w = i % 2 ? 'a' : 'b'; move = { type: 'new' }; }
  else if (g.phase === 'show') { w = n.a ? 'a' : 'b'; move = { type: 'next', hand: g.hand }; }
  else if (g.phase === 'discard') { w = n.a ? 'a' : 'b'; move = { type: 'discard', cards: full[w].hands[w].slice(0, 2) }; }
  else { w = g.peg.turn; move = { type: 'play', card: C.playable(full[w], w)[0] }; }
  const r = await play(w, move), after = r.j.game, o = C.other(w), mine = w === 'a' ? A1.endpoint : B1.endpoint;
  // choosing for the crib: one notice a hand, if they still have to choose
  const hand = `${after.n}.${after.hand}.${o}`, must = after.phase === 'discard' ? move.type !== 'discard' || !full[o].disc[o].length : C.needs(after)[o];
  const want = after.phase === 'done' || (must && !(after.phase === 'discard' && told.has(hand))); if (after.phase === 'discard' && want) told.add(hand);
  if (r.status === 200 && sent.length === (want ? 1 : 0) && sent.every((s) => s.to !== mine && !/undefined|null|NaN/.test(s.title + s.body))) right++; else wrong.push([i, w, move.type, after.phase, want, sent.map((s) => s.body)]);
  for (const s of sent) { titles.add(s.title); bodies.add(s.body); }
}
const all = [...bodies], find = (re) => all.find((x) => re.test(x));
ok(!wrong.length && right > 150, `${right} moves over three games: each told the other player exactly when it was their move` + (wrong.length ? ' ' + JSON.stringify(wrong.slice(0, 3)) : ''));
ok(find(/^\w+ played .+\. The count is \d+\.$/), 'a plain turn: ' + find(/^\w+ played .+\. The count is \d+\.$/));
ok(find(/Go: \w+ can't play on\./) || find(/One for the go, to/), 'a go or a fresh count is explained: ' + [find(/One for the go, to you/), find(/Go: /), find(/for 2\. The count starts/)].filter(Boolean).join(' | '));
ok(find(/^The hand is counted: you \d+, \w+ \d+\.$/) && find(/^121 to \d+\. Play again\?$/) && [...titles].some((t) => /won/.test(t)), 'the deal and the end of the game: ' + [...titles].join(' | '));

// at the table: no notice. Put away: notice.
const reset = async () => { await play('a', { type: 'new', over: true }); sent.length = 0; };
v = (await game('a')).v; await leave('b'); await reset(); await game('b'); const before = sent.length; await play('a', { type: 'new', over: true }); ok(sent.length === before, 'with the table open in front of him, Ben gets no notice');
await leave('b'); await play('a', { type: 'new', over: true }); ok(sent.length === before + 1, 'the moment he puts it away, he does');
// dead phones are dropped, and a push failure never fails a move
await call({ action: 'push', who: 'b', sub: B2 }, code); fate = { [B1.endpoint]: 410, [B2.endpoint]: 500 }; await leave('b'); sent.length = 0;
ok((await play('a', { type: 'new', over: true })).status === 200 && !sent.length, 'a failing push service does not fail the move'); fate = {};
await leave('b'); await play('a', { type: 'new', over: true }); ok(sent.length === 1 && sent[0].to === B2.endpoint, 'a phone that is gone (410) is dropped; one with a passing error is kept');
await call({ action: 'unpush', endpoint: B2.endpoint }, other); await leave('b'); sent.length = 0; await play('a', { type: 'new', over: true }); ok(sent.length === 1, "another calendar can't sign a phone off");
await call({ action: 'unpush', endpoint: B2.endpoint }, code); await leave('b'); sent.length = 0; await play('a', { type: 'new', over: true }); ok(!sent.length, 'turned off, it stays quiet');
// answers to the day's question: only phones that asked, once a day, and only once the writer has finished
{
  const D = '2026-12-18', Q = 'What has felt sweet to you this week?', c2 = await create(), A = phone('qa'), B = phone('qb'), T = phone('qt');
  const ans = (who, text, day = D, q = Q) => call({ action: 'answer', day, who, q, text }, c2);
  await call({ action: 'push', who: 'b', sub: B, turns: false, asks: true }, c2); await call({ action: 'push', who: 'b', sub: T }, c2); await call({ action: 'push', who: 'a', sub: A, turns: true, asks: true }, c2); sent.length = 0;
  ok((await ans('a', '  ')).status === 400 && (await ans('a', 'x', D, 'no question')).status === 400 && !sent.length, 'an empty answer, or one without its question, is refused and tells nobody');
  const two = await Promise.all([ans('a', 'Your laugh.'), ans('a', 'Your laugh.')]);
  ok(two.every((x) => x.status === 200) && sent.length === 1 && sent[0].to === B.endpoint && sent[0].title === "Ada answered today's question" && sent[0].body === 'It opens when you share yours.' && sent[0].tag === 'question' && sent[0].opts.topic === 'question', 'shared: one notice, only to the phone that asked, even when two taps land together: ' + sent[0].title + ' / ' + sent[0].body);
  ok(!/sweet|laugh/.test(JSON.stringify(sent[0])), 'the notice carries neither the question nor the answer');
  await ans('a', 'Your laugh, again.'); await call({ action: 'push', who: 'b', sub: B, turns: true, asks: true }, c2); await ans('a', 'Once more.'); ok(sent.length === 1, 'changing the answer later, or changing settings, does not send another');
  const got = (await call(null, c2)).j.answers; ok(got.length === 1 && got[0].text === 'Once more.' && got[0].q === Q && got[0].who === 'a', 'the answer is kept once, with its question');
  sent.length = 0; await ans('b', 'Tea.'); ok(sent.length === 1 && sent[0].to === A.endpoint && /^Ben/.test(sent[0].title) && sent[0].body === "It's on the Day page, beside yours.", "the other way round it reaches Ada's phone, and says hers is there too");
  sent.length = 0; await ans('a', 'Yes', '2026-12-19'); ok(sent.length === 1, 'the next day is told afresh');
  await call({ action: 'push', who: 'b', sub: B, turns: false, asks: true }, c2); sent.length = 0; await call({ action: 'game', who: 'a', v: 0, move: { type: 'new' } }, c2); ok(sent.length === 1 && sent[0].to === T.endpoint, 'a phone that wants answers only gets no cribbage turns, and an older sign-up still does');
  fate = { [A.endpoint]: 500 }; ok((await ans('b', 'tea', '2026-12-21')).status === 200, 'a failing push service does not fail the answer'); fate = {};
  ok((await call({ action: 'answer', day: D, who: 'a', q: Q, text: 'x' }, 'z'.repeat(32))).status === 404, 'a wrong code cannot leave an answer');
}
server.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
