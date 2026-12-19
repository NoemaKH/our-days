// Notices, by standard Web Push: a cribbage turn, or an answer to the day's question. The server makes its own signing key on first use and
// keeps it in the database, so there is nothing to set up and no secret to copy about. Only the known browser
// push services are ever written to, so a made-up endpoint can't turn this server into a way of reaching somewhere else.
import webpush from 'web-push';
import { needs, other } from '../public/crib.js';
import { short } from '../public/crib-art.js';
import { keepKey } from './store.js';

const SUBJECT = 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'our-99-days.vercel.app');
let keysP = null;
export function pushKeys() {
  if (!keysP) keysP = keepKey('vapid', () => webpush.generateVAPIDKeys()).catch((e) => { keysP = null; throw e; });
  return keysP;
}
const HOST = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const B64 = /^[A-Za-z0-9_-]+=*$/;
export function okEndpoint(e) {
  if (typeof e !== 'string' || e.length > 1000) return false;
  try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && !u.password && HOST.test(u.hostname); } catch { return false; }
}
export function cleanSub(s) {
  const k = (s && s.keys) || {};
  if (!s || !okEndpoint(s.endpoint) || typeof k.p256dh !== 'string' || typeof k.auth !== 'string') return null;
  if (!B64.test(k.p256dh) || !B64.test(k.auth) || Buffer.from(k.p256dh, 'base64url').length !== 65 || Buffer.from(k.auth, 'base64url').length !== 16) return null;
  return { endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth };
}
// the one door out; the tests put their own sender here
export const post = { send: (sub, body, opts) => webpush.sendNotification(sub, body, opts) };
// send one notice to each phone; returns how many were accepted and which endpoints are gone for good
export async function tell(subs, notice) {
  // a newer notice of the same kind replaces one still waiting to be delivered
  const keys = await pushKeys(), opts = { vapidDetails: { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey }, TTL: 86400, urgency: 'high', topic: notice.tag === 'question' ? 'question' : 'cribbage', timeout: 4000 };
  const dead = []; let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try { await post.send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(notice), opts); sent++; }
    catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) dead.push(s.endpoint); else console.error('push failed', (e && (e.statusCode || e.code)) || 'unknown'); }
  }));
  return { sent, dead };
}

// What to tell the other player after `who` moved, or null when there is nothing for them to do.
// `once` names a wait that deserves one notice only (choosing for the crib).
export function turnNotice(before, after, who, names) {
  const to = other(who), me = (names && names[who]) || 'Your partner';
  if (!after) return null;
  if (after.phase === 'done') {
    if (before && before.phase === 'done' && before.n === after.n) return null;
    const won = after.winner === to;
    return { to, title: won ? 'You won at cribbage!' : `${me} won at cribbage`, body: `${after.pegs[after.winner][0]} to ${after.pegs[other(after.winner)][0]}. Play again?` };
  }
  if (!needs(after)[to]) return null;
  const title = 'Your turn in cribbage';
  if (after.phase === 'discard') {
    const fresh = !before || before.n !== after.n || before.hand !== after.hand;
    return { to, title, body: `${fresh ? `${me} dealt hand ${after.hand}.` : `${me} has chosen for the crib.`} Choose your two.`, once: `${after.n}.${after.hand}` };
  }
  if (after.phase === 'show') return { to, title: 'Your deal in cribbage', body: `The hand is counted: you ${after.pegs[to][0]}, ${me} ${after.pegs[who][0]}.` };
  // pegging
  const ev = after.events, i = ev.map((e) => e.kind).lastIndexOf('play');
  if (i < 0) return { to, title, body: `The cut card is ${short(after.starter)}. You lead.` };
  const play = ev[i], rest = ev.slice(i + 1), pts = rest.filter((e) => e.kind === 'peg').reduce((s, e) => s + e.pts, 0), one = rest.find((e) => e.kind === 'go' && e.pts);
  const go = after.peg.said === who && after.peg.count ? (after.hands[who].length ? ` Go: ${me} can't play on.` : ` ${me} is out of cards.`) : '';
  const tail = after.peg.count ? `The count is ${after.peg.count}.${go}` : 'The count starts again. You lead.';
  return { to, title, body: `${me} played ${short(play.card)}${pts ? ` for ${pts}` : ''}.${one ? ` One for the go, to ${one.who === to ? 'you' : me}.` : ''} ${tail}` };
}

// What to tell the partner when `who` has answered today's question. It never carries the question or the answer:
// a lock screen is not private.
export function askNotice(who, names, both) {
  return { title: `${(names && names[who]) || 'Your partner'} answered today's question`, body: both ? 'It\'s on the Day page, beside yours.' : 'It opens when you share yours.', tag: 'question', go: 'day' };
}
