// Cribbage rules: known hands, pegging, and thousands of random games played to the end.
// Run: node scripts/test-crib.mjs  (part of npm test)
import * as C from '../public/crib.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const H = (s) => s.split(' ');
const hand = (h, st, crib = false) => C.scoreHand(H(h), st, crib).total;

ok(hand('5H 5D 5C JS', '5S') === 29, 'the 29 hand: three fives and the jack, cut the fourth five of its suit');
ok(hand('5H 5D 5C 5S', 'TD') === 28, 'four fives and a ten: 28');
ok(hand('4H 4D 5C 6S', '6D') === 24, 'double double run 4-4-5-6-6: 24');
ok(hand('7H 8D 8C 9S', 'KD') === 12, 'double run 7-8-8-9 with a king: two runs of three (6), a pair (2), 7+8 twice (4) = 12');
ok(hand('AH 2H 3H 4H', '9C') === 12, 'A-2-3-4 of hearts cut a 9: two fifteens (4), a run of four (4), a four-card flush (4) = 12');
ok(hand('AH 2H 3H 4H', '9C', true) === 8, 'the same cards as a crib: no four-card flush there, 8');
ok(hand('AH 2H 3H 4H', '9H', true) === 13, 'crib with the starter in suit: a five-card flush, 13');
ok(hand('JH 2C 4D 6S', '9H') === 5 && hand('JC 2C 4D 6S', '9H') === 4, 'his nob: one for the jack of the starter suit (6+9, 2+4+9, nob = 5)');
ok(hand('2C 4D 6S 8H', 'QS') === 0, 'a nineteen hand (no score) counts 0');
ok(hand('3H 3D 3C 9S', '3S') === 24, 'four threes and a nine: six pairs (12), six 3+3+9 fifteens (12) = 24');
ok(C.scoreHand(H('5H 5D 5C JS'), '5S').items.filter((x) => x.why === 'fifteen').length === 8, '29 hand lists all eight fifteens');

const play = (cs) => { const seq = H(cs); const n = seq.reduce((t, c) => t + C.val(c), 0); return C.scorePlay(seq, n).reduce((t, x) => t + x.pts, 0); };
ok(play('7H 8D') === 2, 'pegging: fifteen is two');
ok(play('3H 3D') === 2 && play('3H 3D 3C') === 6 && play('2H 2D 2C 2S') === 12, 'pegging: pair 2, three of a kind 6, four 12');
ok(play('4H 6D 5C') === 2 + 3, 'pegging: run out of order, plus the fifteen');
ok(play('4H 6D 4C 5S') === 3, 'pegging: run counted from the last three only when they are consecutive');
ok(play('TH TD JC AS') === 2, 'pegging: thirty-one is two');
ok(play('3H 4D 3C') === 0, 'pegging: a broken run scores nothing');

// random games: play every game to 121 with random legal moves and check the board adds up
let seed = 7; const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
let games = 0, bad = [], maxHands = 0, sawHeels = 0, saw31 = 0, sawGo = 0;
for (let n = 0; n < 1500; n++) {
  let g = C.newGame(rng); games++;
  for (let step = 0; step < 2000 && g.phase !== 'done'; step++) {
    const before = g.pegs.a[0] + g.pegs.b[0];
    if (g.phase === 'discard') { for (const w of 'ab') if (!g.disc[w].length && g.phase === 'discard') { const h = [...g.hands[w]].sort(() => rng() - 0.5); g = C.apply(g, w, { type: 'discard', cards: h.slice(0, 2) }, rng); } }
    else if (g.phase === 'peg') {
      const w = g.peg.turn, can = C.playable(g, w);
      if (!can.length) { bad.push('stuck: turn with no playable card'); break; }
      g = C.apply(g, w, { type: 'play', card: can[Math.floor(rng() * can.length)] }, rng);
    } else if (g.phase === 'show') {
      const pegSum = g.tally.at(-1); if (pegSum.heels) sawHeels++;
      if (g.hands.a.length || g.hands.b.length) bad.push('show with cards unplayed');
      const c = g.show.map((p) => p.cards.length).join(); if (c !== '4,4,4') bad.push('show parts not 4 cards each: ' + c);
      { const plays = g.events.filter((e) => e.kind === 'play'), last = plays[plays.length - 1], lc = g.events.filter((e) => e.why === 'one for the last card').length;
        if (plays.length !== 8) bad.push('a hand did not play all eight cards');
        if (last.count === 31 ? lc !== 0 : lc !== 1) bad.push(`last card: count ${last.count}, ${lc} last-card points`); }
      { const said = new Set(); for (const e of g.events) { if ((e.kind === 'go' && e.pts) || e.why === 'thirty-one') said.clear(); else if (e.kind === 'go') { if (said.has(e.who)) bad.push('a go said twice in one count'); said.add(e.who); } } }
      { const nd = C.needs(g), d = C.other(g.dealer); if (!nd[d] || nd[g.dealer]) bad.push('at the show, the next dealer is not the one asked to move'); }
      const shown = JSON.stringify(g.show), h0 = g.hand;
      g = C.apply(g, rng() < 0.5 ? 'a' : 'b', { type: 'next', hand: g.hand }, rng);
      if (!g.prev || g.prev.hand !== h0 || JSON.stringify(g.prev.show) !== shown || !g.prev.events.length) bad.push('the last hand was not kept when the next was dealt');
    }
    if (g.pegs.a[0] + g.pegs.b[0] < before) bad.push('a score went down');
    for (const e of g.events) { if (e.why === 'thirty-one') saw31++; if (e.kind === 'go') sawGo++; }
  }
  if (g.phase !== 'done') bad.push('game did not finish');
  const w = g.winner, l = C.other(w);
  if (g.pegs[w][0] !== 121 || g.pegs[l][0] >= 121) bad.push(`final ${g.pegs.a[0]}-${g.pegs.b[0]}`);
  const sum = (who) => g.tally.reduce((t, h) => t + h.peg[who] + h.show[who] + (h.dealer === who ? h.heels + h.crib : 0), 0);
  if (sum(l) !== g.pegs[l][0]) bad.push(`loser tally ${sum(l)} != pegs ${g.pegs[l][0]}`);
  if (sum(w) < 121) bad.push(`winner tally ${sum(w)} < 121`);
  if (g.record.length !== 1 || g.record[0].winner !== w) bad.push('record not written');
  { const nd = C.needs(g); if (!nd.a || !nd.b) bad.push('a finished game does not ask either player to deal again'); }
  { const r2 = C.rematch(g, rng); if (!r2.last || r2.last.winner !== w || r2.last.pegs[w] !== 121 || r2.dealer !== l || r2.prev) bad.push('a rematch did not keep the finished game for the other phone'); }
  maxHands = Math.max(maxHands, g.hand);
}
ok(!bad.length, `${games} random games all finish at exactly 121, scores never fall, the tally matches the pegs` + (bad.length ? ': ' + [...new Set(bad)].slice(0, 5).join(' | ') : ''));
ok(saw31 > 0 && sawGo > 0 && sawHeels > 0, `random games reached thirty-one (${saw31}), a go (${sawGo}) and his heels (${sawHeels})`);

// the rare ending: a lone card after the count went back to 0 still pegs one for the last card
{
  let found = 0, wrong = 0;
  for (let n = 0; n < 60000 && found < 25; n++) {
    const d = C.shuffle(rng), hands = { a: d.slice(0, 4), b: d.slice(4, 8) };
    let g = { n: 1, hand: 1, phase: 'peg', winner: null, pegs: { a: [0, 0], b: [0, 0] }, dealer: 'a', tally: [{ hand: 1, dealer: 'a', heels: 0, peg: { a: 0, b: 0 }, show: { a: 0, b: 0 }, crib: 0 }], events: [], record: [], best: { a: 0, b: 0 },
      hands: { a: [...hands.a], b: [...hands.b] }, kept: hands, crib: d.slice(8, 12), disc: { a: [1, 1], b: [1, 1] }, starter: d[12], deck: [], peg: { count: 0, seq: [], played: [], turn: 'b', last: null, goes: 0 } };
    while (g.phase === 'peg') { const w = g.peg.turn, can = C.playable(g, w); g = C.apply(g, w, { type: 'play', card: can[Math.floor(rng() * can.length)] }, rng); }
    const plays = g.events.filter((e) => e.kind === 'play'), last = plays[plays.length - 1];
    if (g.phase === 'show' && last.count < 10) { found++; if (g.events.filter((e) => e.why === 'one for the last card').length !== 1) wrong++; }
  }
  ok(found >= 5 && !wrong, `a hand ending on a low count after a reset still pegs the last card (${found} found, ${wrong} wrong)`);
}
// a fixed deal, to check the go and the last card by hand
{
  const g = { n: 1, hand: 1, phase: 'peg', winner: null, pegs: { a: [0, 0], b: [0, 0] }, dealer: 'a', tally: [{ hand: 1, dealer: 'a', heels: 0, peg: { a: 0, b: 0 }, show: { a: 0, b: 0 }, crib: 0 }], events: [], record: [], best: { a: 0, b: 0 },
    hands: { a: ['QH', 'KD', 'QS', '8C'], b: ['9S', 'JD', 'KC', 'AH'] }, kept: { a: ['QH', 'KD', 'QS', '8C'], b: ['9S', 'JD', 'KC', 'AH'] }, crib: ['3H', '4H', '6S', '8D'], disc: { a: [1, 1], b: [1, 1] }, starter: '7C', deck: [],
    peg: { count: 0, seq: [], played: [], turn: 'b', last: null, goes: 0 } };
  let s = C.apply(g, 'b', { type: 'play', card: 'JD' }, rng);  // 10
  s = C.apply(s, 'a', { type: 'play', card: 'QH' }, rng);        // 20 (J then Q: no pair, no run)
  s = C.apply(s, 'b', { type: 'play', card: '9S' }, rng);        // 29: a holds K Q 8, none fits
  ok(s.peg.turn === 'b' && s.events.some((e) => e.kind === 'go' && e.who === 'a'), 'a player who can\'t fit a card says go, and the other plays on');
  s = C.apply(s, 'b', { type: 'play', card: 'AH' }, rng);        // 30, b can't play K; go point to b
  ok(s.pegs.b[0] === 1 && s.peg.count === 0 && s.peg.turn === 'a', 'one for the go to the last player; the count starts again with the other player');
  s = C.apply(s, 'a', { type: 'play', card: 'KD' }, rng);        // 10
  s = C.apply(s, 'b', { type: 'play', card: 'KC' }, rng);        // 20, pair -> 2
  ok(s.pegs.b[0] === 3, 'a pair during play pegs two');
  s = C.apply(s, 'a', { type: 'play', card: 'QS' }, rng);        // 30: b is out, a can't fit the 8
  ok(s.pegs.a[0] === 1 && s.peg.count === 0 && s.peg.turn === 'a', 'with the other hand empty, the go is still one, and the count restarts');
  let threw = ''; try { C.apply(s, 'b', { type: 'play', card: 'KC' }, rng); } catch (e) { threw = e.message; }
  ok(/not your turn/.test(threw), 'a move out of turn is refused');
  s = C.apply(s, 'a', { type: 'play', card: '8C' }, rng);
  ok(s.tally[0].peg.a === 2 && s.pegs.a[0] === 2 + s.show[1].total + s.show[2].total && s.phase === 'show' && s.show.map((p) => p.who + p.what).join() === 'bhand,ahand,acrib', 'one for the last card, then the show: the other player\'s hand, the dealer\'s, the crib');
}
{
  // a wrong turn, a card you don't hold, and a second discard are all refused
  let g = C.newGame(rng); const w = C.other(g.dealer), d = g.dealer;
  const t = (f) => { try { f(); return ''; } catch (e) { return e instanceof C.MoveError ? e.message : 'OTHER ' + e; } };
  ok(/two of your own/.test(t(() => C.apply(g, w, { type: 'discard', cards: [g.hands[d][0], g.hands[d][1]] }, rng))), "you can't discard the other player's cards");
  g = C.apply(g, w, { type: 'discard', cards: g.hands[w].slice(0, 2) }, rng);
  ok(/already/.test(t(() => C.apply(g, w, { type: 'discard', cards: g.hands[w].slice(0, 2) }, rng))), 'a second discard is refused');
  ok(/Not the time/.test(t(() => C.apply(g, w, { type: 'play', card: g.hands[w][0] }, rng))), 'no playing before both have discarded');
  g = C.apply(g, d, { type: 'discard', cards: g.hands[d].slice(0, 2) }, rng);
  if (g.phase === 'peg') ok(/not your turn/.test(t(() => C.apply(g, d, { type: 'play', card: g.hands[d][0] }, rng))), 'the dealer waits for the other player to lead');
  const v = C.view(g, w);
  ok(!('deck' in v) && typeof v.hands[d] === 'number' && Array.isArray(v.hands[w]) && typeof v.crib === 'number', "a phone's view leaves out the deck, the other hand and the crib");
  const v0 = C.view(C.newGame(rng), 'a'); ok(v0.starter === null, 'the starter stays hidden during the discard');
}
// setting a game aside: noted in the record, with who did it, and handed to the other phone
{
  let g = C.newGame(rng); for (const w of 'ab') g = C.apply(g, w, { type: 'discard', cards: g.hands[w].slice(0, 2) }, rng);
  const at = { a: g.pegs.a[0], b: g.pegs.b[0] }, n2 = C.rematch(g, rng, { setAside: 'b' });
  const r = n2.record[n2.record.length - 1];
  ok(r && r.setAside && r.by === 'b' && r.a === at.a && r.b === at.b && !r.winner, 'a game set aside is noted in the scorecard at its score, with who set it aside, and wins nobody anything');
  ok(n2.last && n2.last.setAside && n2.last.by === 'b' && n2.n === g.n + 1, 'the new game carries word of the set-aside one for the other phone');
}
// a go is said once per count (the scenario that logged it twice)
{
  const st = (ha, hb) => ({ n: 1, hand: 1, phase: 'peg', winner: null, pegs: { a: [0, 0], b: [0, 0] }, dealer: 'b', tally: [{ hand: 1, dealer: 'b', heels: 0, peg: { a: 0, b: 0 }, show: { a: 0, b: 0 }, crib: 0 }], events: [], record: [], best: { a: 0, b: 0 },
    hands: { a: H(ha), b: H(hb) }, kept: { a: H(ha), b: H(hb) }, crib: H('2S 3S 4S 5S'), starter: '9D', peg: { count: 0, seq: [], played: [], turn: 'a', last: null, goes: 0 } });
  let g = st('KH QH 5C 2D', 'KD 9C 8C 7C');
  for (const [w, c] of [['a', 'KH'], ['b', 'KD'], ['a', '5C'], ['a', '2D']]) g = C.apply(g, w, { type: 'play', card: c }, rng);
  const goes = g.events.filter((e) => e.kind === 'go').map((e) => e.who + ':' + (e.why || 'go'));
  ok(JSON.stringify(goes) === JSON.stringify(['b:go', 'a:one for the go']), `a player who can't go is logged saying go once, however many cards follow (${goes.join(', ')})`);
}
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
