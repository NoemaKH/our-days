// Cribbage for two, six-card game to 121. One engine, run by the server (which holds the deck
// and decides every move) and loaded by the phones (to explain a count and dim a card that won't fit).
// A card is two characters: rank (A 2-9 T J Q K) and suit (S H D C).
export const RANKS = 'A23456789TJQK', SUITS = 'SHDC';
export const rank = (c) => RANKS.indexOf(c[0]) + 1;
export const val = (c) => Math.min(10, rank(c));
export const suit = (c) => c[1];
export const other = (w) => (w === 'a' ? 'b' : 'a');
export const WIN = 121;
const RNAME = ['', 'ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];
export const rankName = (c) => RNAME[rank(c)];

export function deck() { const d = []; for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; }
export function shuffle(rng) {
  const d = deck();
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// ---------- scoring a play during pegging ----------
// seq: the cards played since the count last went back to zero, in order.
export function scorePlay(seq, count) {
  const out = [];
  if (count === 15) out.push({ pts: 2, why: 'fifteen' });
  if (count === 31) out.push({ pts: 2, why: 'thirty-one' });
  const last = seq[seq.length - 1];
  let k = 1; while (k < seq.length && rank(seq[seq.length - 1 - k]) === rank(last)) k++;
  if (k === 2) out.push({ pts: 2, why: 'a pair' });
  else if (k === 3) out.push({ pts: 6, why: 'three of a kind' });
  else if (k === 4) out.push({ pts: 12, why: 'four of a kind' });
  for (let L = seq.length; L >= 3; L--) {
    const rs = seq.slice(-L).map(rank), set = new Set(rs);
    if (set.size === L && Math.max(...rs) - Math.min(...rs) === L - 1) { out.push({ pts: L, why: `a run of ${L}` }); break; }
  }
  return out;
}

// ---------- counting a hand or the crib in the show ----------
// Every scoring combination is listed with its cards, so the phones can say the count aloud
// the traditional way ("fifteen two, fifteen four, and a pair is six").
export function scoreHand(hand, starter, isCrib) {
  const all = [...hand, starter], items = [];
  for (let m = 1; m < 32; m++) {
    const cs = all.filter((_, i) => m & (1 << i));
    if (cs.length >= 2 && cs.reduce((t, c) => t + val(c), 0) === 15) items.push({ pts: 2, why: 'fifteen', cards: cs });
  }
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (rank(all[i]) === rank(all[j])) items.push({ pts: 2, why: 'a pair', cards: [all[i], all[j]] });
  // runs: the longest stretch of consecutive ranks, once for every way of choosing its cards
  const by = {}; for (const c of all) (by[rank(c)] = by[rank(c)] || []).push(c);
  for (let lo = 1; lo <= 13; lo++) {
    if (!by[lo] || by[lo - 1]) continue;
    let hi = lo; while (by[hi + 1]) hi++;
    const L = hi - lo + 1; if (L < 3) continue;
    let combos = [[]];
    for (let r = lo; r <= hi; r++) combos = combos.flatMap((p) => by[r].map((c) => [...p, c]));
    for (const cs of combos) items.push({ pts: L, why: `a run of ${L}`, cards: cs });
  }
  const s0 = suit(hand[0]);
  if (hand.every((c) => suit(c) === s0)) {
    if (suit(starter) === s0) items.push({ pts: 5, why: 'a flush of five', cards: all });
    else if (!isCrib) items.push({ pts: 4, why: 'a flush', cards: [...hand] });
  }
  for (const c of hand) if (c[0] === 'J' && suit(c) === suit(starter)) items.push({ pts: 1, why: 'one for his nob', cards: [c] });
  return { items, total: items.reduce((t, x) => t + x.pts, 0) };
}

// ---------- the game ----------
// A game's state is plain JSON. `deck` and an unrevealed `starter` never leave the server (see view()).
export function newGame(rng, opts = {}) {
  const g = {
    n: (opts.n || 0) + 1, hand: 0, phase: 'discard', winner: null, at: Date.now(), started: Date.now(),
    pegs: { a: [0, 0], b: [0, 0] }, // [front, back]: the back peg is where the front one was before the last score
    cutFor: null, dealer: opts.dealer || null, tally: [], events: [], record: opts.record || [], best: opts.best || { a: 0, b: 0 },
    prev: null, last: opts.last || null, // the hand before this one, and the game before this one, for whoever was away
  };
  if (!g.dealer) {
    // cut for deal: the lower card deals; equal ranks cut again
    let ca, cb; do { const d = shuffle(rng); ca = d[0]; cb = d[1]; } while (rank(ca) === rank(cb));
    g.cutFor = { a: ca, b: cb }; g.dealer = rank(ca) < rank(cb) ? 'a' : 'b';
  }
  deal(g, rng);
  return g;
}

function deal(g, rng) {
  // keep the hand just counted, so a phone that wasn't looking can still see it
  if (g.show) g.prev = { hand: g.hand, dealer: g.dealer, starter: g.starter, show: g.show, events: g.events, pegs: JSON.parse(JSON.stringify(g.pegs)) };
  const d = shuffle(rng), pone = other(g.dealer);
  g.hand += 1; g.phase = 'discard';
  g.hands = { a: [], b: [] };
  for (let i = 0; i < 12; i++) g.hands[i % 2 === 0 ? pone : g.dealer].push(d[i]);
  for (const w of 'ab') g.hands[w].sort(byRank);
  g.deck = d.slice(12); g.starter = null; g.crib = []; g.disc = { a: [], b: [] }; g.kept = { a: [], b: [] };
  g.peg = null; g.show = null; g.events = [];
  g.tally.push({ hand: g.hand, dealer: g.dealer, heels: 0, peg: { a: 0, b: 0 }, show: { a: 0, b: 0 }, crib: 0 });
}
const byRank = (x, y) => rank(x) - rank(y) || SUITS.indexOf(suit(x)) - SUITS.indexOf(suit(y));

// add points; returns true when that wins the game (and stops it there, the way the board does)
function score(g, who, pts, why, kind, extra = {}) {
  if (!pts || g.phase === 'done') return g.phase === 'done';
  const p = g.pegs[who]; g.pegs[who] = [Math.min(WIN, p[0] + pts), p[0]];
  g.events.push({ who, pts, why, kind, at: Date.now(), ...extra });
  const t = g.tally[g.tally.length - 1];
  if (kind === 'peg' || kind === 'go') t.peg[who] += pts; else if (kind === 'heels') t.heels += pts; else if (kind === 'crib') t.crib += pts; else if (kind === 'show') t.show[who] += pts;
  if (g.pegs[who][0] >= WIN) { finish(g, who); return true; }
  return false;
}
function finish(g, who) {
  g.phase = 'done'; g.winner = who;
  const lose = g.pegs[other(who)][0];
  g.record = [...g.record, { n: g.n, winner: who, a: g.pegs.a[0], b: g.pegs.b[0], skunk: lose < 61 ? 2 : lose < 91 ? 1 : 0, hands: g.hand, at: Date.now() }].slice(-200);
}

const canPlay = (g, w) => g.hands[w].some((c) => g.peg.count + val(c) <= 31);
export const playable = (g, w) => (g.phase === 'peg' && g.peg && g.peg.turn === w && Array.isArray(g.hands[w]) ? g.hands[w].filter((c) => g.peg.count + val(c) <= 31) : []);

// whose move is it? (both, during the discard, until each has sent two to the crib)
export function needs(g) {
  if (!g) return { a: false, b: false };
  if (g.phase === 'discard') return { a: g.disc.a.length === 0, b: g.disc.b.length === 0 };
  if (g.phase === 'peg') return { a: g.peg.turn === 'a', b: g.peg.turn === 'b' };
  if (g.phase === 'show') { const d = other(g.dealer); return { a: d === 'a', b: d === 'b' }; } // the next dealer deals
  if (g.phase === 'done') return { a: true, b: true }; // either may start the next game
  return { a: false, b: false };
}

export class MoveError extends Error {}
const no = (m) => { throw new MoveError(m); };

// Apply one move. Returns the new state; throws MoveError for a move the rules don't allow.
export function apply(g0, who, move, rng) {
  if (who !== 'a' && who !== 'b') no('who');
  const g = JSON.parse(JSON.stringify(g0)); g.at = Date.now();
  const t = move && move.type;
  if (t === 'discard') {
    if (g.phase !== 'discard') no('Not the time to discard.');
    if (g.disc[who].length) no('Your two are already in the crib.');
    const cs = move.cards;
    if (!Array.isArray(cs) || cs.length !== 2 || cs[0] === cs[1] || !cs.every((c) => g.hands[who].includes(c))) no('Choose two of your own cards.');
    g.disc[who] = [...cs]; g.hands[who] = g.hands[who].filter((c) => !cs.includes(c)); g.kept[who] = [...g.hands[who]];
    g.events.push({ who, kind: 'discard', at: Date.now() });
    if (g.disc.a.length && g.disc.b.length) {
      g.crib = [...g.disc.a, ...g.disc.b].sort(byRank);
      g.starter = g.deck[Math.floor(rng() * g.deck.length)];
      g.phase = 'peg'; g.peg = { count: 0, seq: [], played: [], turn: other(g.dealer), last: null, goes: 0 };
      g.events.push({ who: other(g.dealer), kind: 'cut', card: g.starter, at: Date.now() });
      if (g.starter[0] === 'J' && score(g, g.dealer, 2, 'two for his heels', 'heels')) return g;
      advance(g);
    }
    return g;
  }
  if (t === 'play') {
    if (g.phase !== 'peg') no('Not the time to play.');
    if (g.peg.turn !== who) no('It\'s not your turn.');
    const c = move.card;
    if (!g.hands[who].includes(c)) no('That card isn\'t in your hand.');
    if (g.peg.count + val(c) > 31) no('That would take the count past 31.');
    g.hands[who] = g.hands[who].filter((x) => x !== c);
    g.peg.count += val(c); g.peg.seq.push(c); g.peg.last = who;
    const sc = scorePlay(g.peg.seq, g.peg.count), pts = sc.reduce((s, x) => s + x.pts, 0);
    g.peg.played.push({ who, card: c, count: g.peg.count, pts, round: g.peg.goes });
    g.events.push({ who, kind: 'play', card: c, count: g.peg.count, at: Date.now() });
    for (const x of sc) if (score(g, who, x.pts, x.why, 'peg', { card: c, count: g.peg.count })) return g;
    if (g.peg.count === 31) resetCount(g, who);
    else g.peg.turn = other(who);
    advance(g);
    return g;
  }
  if (t === 'next') {
    if (g.phase !== 'show') no('The hand isn\'t over yet.');
    if (move.hand !== g.hand) no('That hand has already been dealt on.');
    g.dealer = other(g.dealer); deal(g, rng);
    return g;
  }
  no('Unknown move.');
}

function resetCount(g, lastWho) {
  g.peg.count = 0; g.peg.seq = []; g.peg.goes += 1; g.peg.turn = other(lastWho); g.peg.said = null;
}

// Move the hand on through everything that isn't a choice: a "go", the last card, the show.
function advance(g) {
  for (let guard = 0; guard < 64 && g.phase === 'peg'; guard++) {
    const p = g.peg.turn, q = other(p);
    if (!g.hands.a.length && !g.hands.b.length) {
      if (g.peg.count > 0 && score(g, g.peg.last, 1, 'one for the last card', 'go')) return;
      return startShow(g);
    }
    if (canPlay(g, p)) return;
    if (canPlay(g, q)) {
      if (g.hands[p].length && g.peg.said !== p) g.events.push({ who: p, kind: 'go', count: g.peg.count, at: Date.now() });
      g.peg.said = p; g.peg.turn = q; return;
    }
    // neither can play: one for the go to whoever played last, and the count starts again
    // a player says go once per count, however many cards the other plays after it
    if (g.hands[p].length && g.peg.last !== p && g.peg.said !== p) g.events.push({ who: p, kind: 'go', count: g.peg.count, at: Date.now() });
    const last = g.peg.last;
    if (g.hands.a.length || g.hands.b.length) {
      if (score(g, last, 1, 'one for the go', 'go')) return;
      resetCount(g, last);
    }
  }
}

function startShow(g) {
  g.phase = 'show'; const pone = other(g.dealer);
  const parts = [
    { who: pone, what: 'hand', cards: g.kept[pone] },
    { who: g.dealer, what: 'hand', cards: g.kept[g.dealer] },
    { who: g.dealer, what: 'crib', cards: g.crib },
  ];
  g.show = parts.map((p) => {
    const s = scoreHand(p.cards, g.starter, p.what === 'crib');
    return { ...p, items: s.items, total: s.total, counted: false };
  });
  for (const p of g.show) {
    if (g.phase === 'done') break;
    p.counted = true;
    if (p.what === 'hand') g.best[p.who] = Math.max(g.best[p.who] || 0, p.total);
    if (score(g, p.who, p.total, p.what === 'crib' ? 'the crib' : 'the hand', p.what === 'crib' ? 'crib' : 'show')) break;
  }
}

// What a phone may see. Both phones hold the same code, so the server can't prove which phone is
// asking: this keeps the deck and the unrevealed starter on the server, and leaves the other
// player's cards out of what is sent to each phone. It is a courtesy, not a lock.
export function view(g, who) {
  if (!g) return null;
  const v = JSON.parse(JSON.stringify(g)); delete v.deck;
  const open = g.phase === 'show' || g.phase === 'done';
  if (!open) {
    for (const w of 'ab') if (w !== who) { v.hands[w] = g.hands[w].length; v.kept[w] = []; v.disc[w] = g.disc[w].length; }
    v.crib = g.crib.length;
  }
  if (g.phase === 'discard') v.starter = null;
  return v;
}

// A new game after one ends: the record and best hands carry on, and whoever lost deals first.
// A game set aside with "Start a new game" is written into the record, marked as such, and the
// other phone is told who set it aside. The record and best hands carry on; whoever lost deals first.
export function rematch(g, rng, opts = {}) {
  if (!g) return newGame(rng, {});
  const pegs = { a: g.pegs.a[0], b: g.pegs.b[0] };
  let record = g.record || [], last;
  if (g.phase !== 'done' && opts.setAside) {
    record = [...record, { n: g.n, setAside: true, by: opts.setAside, a: pegs.a, b: pegs.b, hands: g.hand, at: Date.now() }].slice(-200);
    last = { n: g.n, setAside: true, by: opts.setAside, pegs, at: Date.now() };
  } else last = { n: g.n, winner: g.winner, pegs, show: g.show, starter: g.starter, hand: g.hand, dealer: g.dealer, at: Date.now() };
  return newGame(rng, { n: g.n, record, best: g.best, dealer: g.winner ? other(g.winner) : null, last });
}
