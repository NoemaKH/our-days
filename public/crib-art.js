// The art for cribbage, drawn in code so it stays crisp at any size and costs no image downloads.
// One palette binds the board and the deck: the indigo of a woodblock night, washi paper,
// beni red, sea foam and gold. Original drawings in a woodblock (ukiyo-e) manner; no copied artwork.
export const P = {
  night: '#0B1630', indigo: '#1B2D55', prussian: '#14386B', sea: '#2F6F7E', foam: '#E9F0F2',
  washi: '#F4EEDC', washi2: '#E9DFC6', sumi: '#1E1E24', beni: '#B8352B', vermilion: '#D2502E',
  gold: '#E2C27A', moss: '#2F4A36', spruce: '#23413F', birch: '#EDE4CC', bark: '#6B4A32',
  mine: '#A9C3EA', theirs: '#F2DE9E',
};
const SUIT = {
  S: { name: 'spades', ink: '#1F3A5F', sky: '#3B5C8C', spirit: 'Gran', motif: 'spruce' },
  H: { name: 'hearts', ink: '#B8352B', sky: '#D98C80', spirit: 'Tsubaki', motif: 'camellia' },
  D: { name: 'diamonds', ink: '#C4462A', sky: '#E2A27A', spirit: 'Momiji', motif: 'maple' },
  C: { name: 'clubs', ink: '#2F4A36', sky: '#7C9A7A', spirit: 'Alvering', motif: 'ring' },
};
export const SUIT_SIGN = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME = (s) => SUIT[s].name;
export const rankLabel = (c) => (c[0] === 'T' ? '10' : c[0]);
export const cardName = (c) => `${({ A: 'ace', T: 'ten', J: 'jack', Q: 'queen', K: 'king' })[c[0]] || c[0]} of ${SUIT[c[1]].name}`;
export const short = (c) => rankLabel(c) + SUIT_SIGN[c[1]];

// suit signs in a 20 × 20 box
const PIP = {
  H: '<path d="M10 18.5C2.6 13 0 9 0 5.8 0 2.8 2.3.6 5 .6c2 0 3.8 1.2 5 3.1C11.2 1.8 13 .6 15 .6c2.7 0 5 2.2 5 5.2 0 3.2-2.6 7.2-10 12.7z"/>',
  D: '<path d="M10 0l7.6 10L10 20 2.4 10z"/>',
  S: '<path d="M10 0c4 5.2 10 8 10 12.3 0 2.7-2.3 4.3-4.8 4.3-1.7 0-3.2-.9-4-2.1.3 2.1 1.2 4 3 5.5H5.8c1.8-1.5 2.7-3.4 3-5.5-.8 1.2-2.3 2.1-4 2.1C2.3 16.6 0 15 0 12.3 0 8 6 5.2 10 0z"/>',
  C: '<circle cx="10" cy="5.2" r="4.6"/><circle cx="4.9" cy="11.6" r="4.6"/><circle cx="15.1" cy="11.6" r="4.6"/><path d="M9 12.5q0 4.6-3 7.5h8q-3-2.9-3-7.5z"/>',
};
const pip = (s, x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size / 20})" fill="${fill}">${PIP[s]}</g>`;

// ---------- the vignettes: one spirit of the wood for each suit ----------
function maplePath(cx, cy, R) {
  const pts = [], L = [1, .42, .78, .4, .62, .38, .5];
  for (let i = 0; i < 14; i++) {
    const side = i < 7 ? 1 : -1, k = i < 7 ? i : 13 - i, a = -Math.PI / 2 + side * k * (Math.PI * 0.86 / 6);
    const r = R * L[k]; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
}
function motif(s, big) {
  const k = big ? 1.25 : 1, T = (inner) => `<g transform="translate(50 74) scale(${k}) translate(-50 -74)">${inner}</g>`;
  if (s === 'S') return T(`<circle cx="66" cy="44" r="7" fill="${P.gold}"/><circle cx="69" cy="42" r="6" fill="${P.washi}"/>
    <rect x="47.5" y="88" width="5" height="10" fill="${P.bark}"/>
    <path d="M50 42l-11 16h22zM50 50l-15 20h30zM50 60l-19 28h38z" fill="${P.spruce}" stroke="${P.sumi}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M44 58h4M54 58h3M40 70h5M55 70h6M36 88h6M58 88h7" stroke="${P.washi}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M24 98q26-6 52 0" stroke="${P.sumi}" stroke-width="1.2" fill="none"/>`);
  if (s === 'H') {
    let petals = ''; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; petals += `<circle cx="${(50 + 9 * Math.cos(a)).toFixed(1)}" cy="${(68 + 9 * Math.sin(a)).toFixed(1)}" r="9.5" fill="${P.beni}" stroke="${P.sumi}" stroke-width="1.1"/>`; }
    return T(`<path d="M50 82q-20 4-26 18q16 2 26-12zM52 80q20 2 26 16q-17 4-26-10z" fill="${P.moss}" stroke="${P.sumi}" stroke-width="1.1"/>
      <path d="M30 98q12-8 20-14M74 94q-12-6-22-12" stroke="${P.washi}" stroke-width=".9" fill="none"/>${petals}
      <circle cx="50" cy="68" r="6" fill="${P.gold}" stroke="${P.sumi}" stroke-width=".8"/>
      <path d="M50 68l-3-4M50 68l3-4M50 68l-4 1M50 68l4 1M50 68v-5" stroke="${P.sumi}" stroke-width=".7"/>`);
  }
  if (s === 'D') return T(`<path d="M22 100q14-6 28 0t28 0" stroke="${P.sea}" stroke-width="1.4" fill="none"/>
    <path d="M50 92q2 6 0 10" stroke="${P.bark}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="${maplePath(50, 72, 26)}" fill="${P.vermilion}" stroke="${P.sumi}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M50 92V50M50 80l-16-10M50 80l16-10M50 86l-10 4M50 86l10 4" stroke="${P.washi}" stroke-width="1" opacity=".8"/>`);
  // clubs: a fairy ring of birch-pale mushrooms on moss, a fern uncurling beside them
  const shroom = (x, y, w) => `<path d="M${x - w * .18} ${y}h${w * .36}v${w * .5}h-${w * .36}z" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1"/>
    <path d="M${x - w / 2} ${y + 1}q${w / 2}-${w * .75} ${w} 0z" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1.1"/>
    <circle cx="${x - w * .18}" cy="${y - w * .18}" r="${w * .06}" fill="${P.sumi}"/><circle cx="${x + w * .16}" cy="${y - w * .24}" r="${w * .05}" fill="${P.sumi}"/>`;
  return T(`<ellipse cx="50" cy="96" rx="30" ry="7" fill="${P.moss}" stroke="${P.sumi}" stroke-width="1.1"/>
    <path d="M66 94q2-22-6-30q-8-6-12 2q-2 6 4 6q4 0 3-4" stroke="${P.moss}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M65 86l6-3M64 78l6-4M62 71l5-5M60 66l2-6M66 90l-6-1M64 82l-6-2M62 74l-5-1" stroke="${P.moss}" stroke-width="1.8" stroke-linecap="round"/>
    ${shroom(36, 84, 22)}${shroom(52, 88, 16)}${shroom(26, 92, 12)}
    <circle cx="44" cy="58" r="1.3" fill="${P.gold}"/><circle cx="58" cy="52" r="1" fill="${P.gold}"/><circle cx="34" cy="64" r=".9" fill="${P.gold}"/>`);
}

// ---------- the court: fae of the northern wood ----------
function court(r, s) {
  const ink = SUIT[s].ink;
  if (r === 'J') { // Kitsune, the fox spirit
    let tails = ''; for (let i = 0; i < 5; i++) { const a = -150 + i * 30; tails += `<path d="M50 84q-4-30 ${(-6 + i * 3)} -44" transform="rotate(${a + 90} 50 84)" stroke="${ink}" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>`; }
    return `${tails}<path d="M50 106L31 70 27 40l14 15 9-4 9 4 14-15-4 30z" fill="${P.washi}" stroke="${P.sumi}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M30 44l9 10-5 3zM70 44l-9 10 5 3z" fill="${ink}"/>
      <path d="M37 70q5-5 10-1M63 70q-5-5-10-1" stroke="${P.sumi}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M38 64q4-4 8-2M62 64q-4-4-8-2M45 58l5 6 5-6" stroke="${P.beni}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="50" cy="100" rx="3.2" ry="2.4" fill="${P.sumi}"/><path d="M50 84v8M44 92q6 6 12 0" stroke="${P.beni}" stroke-width="1.2" fill="none"/>`;
  }
  if (r === 'Q') { // Tsuru, the crane maiden
    return `<circle cx="34" cy="46" r="13" fill="${P.gold}" opacity=".9"/>
      <path d="M18 112q10-34 32-46q-8 20-4 46z" fill="${ink}" opacity=".85" stroke="${P.sumi}" stroke-width="1"/>
      <path d="M30 112q16-30 30-36q-4 18 2 36z" fill="${P.washi}" stroke="${P.sumi}" stroke-width="1.2"/>
      <path d="M46 112q-2-34 8-52q6-12 4-18" stroke="${P.washi}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M46 112q-2-34 8-52q6-12 4-18" stroke="${P.sumi}" stroke-width="1.1" fill="none" transform="translate(3.4 0)"/>
      <path d="M50 50q-4-14 6-14q10 0 8 10q6 4 20 10q-16-2-24-2z" fill="${P.washi}" stroke="${P.sumi}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M54 37q4-4 8 0" stroke="${P.beni}" stroke-width="3.6" stroke-linecap="round" fill="none"/>
      <circle cx="59" cy="44" r="1.3" fill="${P.sumi}"/><path d="M56 54q-4 6-10 10" stroke="${P.sumi}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  }
  // K — Elg, the elk king of the forest, crowned with stars
  const tine = (sx) => `<path d="M${50 + sx * 10} 58q${sx * 10}-6 ${sx * 16}-20l${sx * 2} 9 ${sx * 5}-14 ${sx * 1} 11 ${sx * 6}-10q${sx * 2} 14 -${sx * 8} 22q-${sx * 10} 6 -${sx * 20} 8z" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1.2" stroke-linejoin="round"/>`;
  return `<path d="M38 34l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1zM62 30l1.5 3 3 .6-2.2 2 .6 3-2.9-1.4-2.9 1.4.6-3-2.2-2 3-.6zM50 26l1 2.4 2.6.4-1.9 1.8.5 2.6-2.2-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="${P.gold}"/>
    ${tine(-1)}${tine(1)}
    <path d="M36 62l-8-4q2 8 10 10zM64 62l8-4q-2 8-10 10z" fill="${P.bark}" stroke="${P.sumi}" stroke-width="1"/>
    <path d="M40 60q10-6 20 0l2 30q-2 16-12 18q-10-2-12-18z" fill="${P.bark}" stroke="${P.sumi}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M44 98q6 6 12 0q-1 8-6 8q-5 0-6-8z" fill="${P.sumi}"/>
    <circle cx="44.5" cy="74" r="1.8" fill="${P.washi}"/><circle cx="55.5" cy="74" r="1.8" fill="${P.washi}"/>
    <path d="M42 66q3-2 6 0M52 66q3-2 6 0" stroke="${ink}" stroke-width="1.6" fill="none"/>
    <path d="M44 108q6 6 12 0" stroke="${ink}" stroke-width="2.2" fill="none"/>`;
}

// ---------- the aces: a folk spirit for each suit's wood ----------
const ACE_NAME = { S: 'Nisse', H: 'Kodama', D: 'Shika', C: 'Tusse' };
function ace(s) {
  if (s === 'S') { // the nisse, the farm's small keeper, under a spruce in snow
    return `<circle cx="68" cy="50" r="6" fill="${P.gold}"/><circle cx="70.5" cy="48.5" r="5" fill="${P.washi}"/>
      <rect x="35" y="86" width="4" height="10" fill="${P.bark}"/>
      <path d="M37 46l-9 13h18zM37 53l-12 17h24zM37 62l-15 24h30z" fill="${P.spruce}" stroke="${P.sumi}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M31 62h4M40 62h3M27 74h5M41 74h5" stroke="${P.washi}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M53 100q1-16 11-17q10 1 11 17z" fill="#55657A" stroke="${P.sumi}" stroke-width="1.1"/>
      <circle cx="64" cy="79" r="5.2" fill="#F1D3B5" stroke="${P.sumi}" stroke-width=".9"/>
      <path d="M58.5 80q5.5 15 11 0q-5.5 4-11 0z" fill="${P.washi}" stroke="${P.sumi}" stroke-width=".9"/>
      <path d="M57.5 78q2-18 15-23q-6 9-3 23z" fill="${P.beni}" stroke="${P.sumi}" stroke-width="1.1" stroke-linejoin="round"/>
      <circle cx="64.4" cy="80.6" r="1.7" fill="#E09A84"/><circle cx="62" cy="78.6" r=".7" fill="${P.sumi}"/><circle cx="66.6" cy="78.6" r=".7" fill="${P.sumi}"/>
      <path d="M22 100q28-6 56 0" stroke="${P.sumi}" stroke-width="1.1" fill="none"/>`;
  }
  if (s === 'H') { // a kodama, the spirit that lives in an old tree, beneath a camellia branch
    let fl = ''; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; fl += `<circle cx="${(66 + 5.4 * Math.cos(a)).toFixed(1)}" cy="${(52 + 5.4 * Math.sin(a)).toFixed(1)}" r="5.6" fill="${P.beni}" stroke="${P.sumi}" stroke-width=".9"/>`; }
    return `<path d="M24 44q22 2 46 10" stroke="${P.bark}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M36 47q-4-8 4-11q2 7-4 11zM50 50q2-9 10-8q-3 8-10 8z" fill="${P.moss}" stroke="${P.sumi}" stroke-width=".8"/>${fl}
      <circle cx="66" cy="52" r="3.4" fill="${P.gold}" stroke="${P.sumi}" stroke-width=".6"/>
      <path d="M38 102q-2-16 4-22q8-4 16 0q6 6 4 22z" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1.1"/>
      <ellipse cx="50" cy="72" rx="11" ry="10" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1.1" transform="rotate(-8 50 72)"/>
      <ellipse cx="46" cy="71" rx="1.6" ry="2.2" fill="${P.sumi}"/><ellipse cx="54" cy="70" rx="1.6" ry="2.2" fill="${P.sumi}"/><ellipse cx="50.5" cy="77" rx="1.4" ry="1.8" fill="${P.sumi}"/>
      <path d="M44 88l-6 6M56 88l6 5" stroke="${P.sumi}" stroke-width="1" stroke-linecap="round"/>
      <circle cx="31" cy="66" r="1" fill="${P.gold}"/><circle cx="70" cy="80" r="1.2" fill="${P.gold}"/><circle cx="34" cy="86" r=".8" fill="${P.gold}"/>`;
  }
  if (s === 'D') { // the shika, the deer that carries messages for the gods, under falling maple
    const leaf = (x, y, r) => `<path d="${maplePath(x, y, r)}" fill="${P.vermilion}" stroke="${P.sumi}" stroke-width=".7" stroke-linejoin="round"/>`;
    return `${leaf(30, 50, 8)}${leaf(70, 46, 6)}${leaf(26, 74, 5)}
      <path d="M22 104q14-5 28 0t28 0" stroke="${P.sea}" stroke-width="1.4" fill="none"/>
      <path d="M38 88l-1 14M44 90v13M58 90l1 13M63 87l2 14" stroke="${P.bark}" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="50" cy="84" rx="16" ry="8.5" fill="#A86A3C" stroke="${P.sumi}" stroke-width="1.1"/>
      <path d="M58 82q2-12 5-17l6 1q-2 10-5 17z" fill="#A86A3C" stroke="${P.sumi}" stroke-width="1"/>
      <path d="M62 66q3-6 11-4q2 3-2 5l-8 2z" fill="#A86A3C" stroke="${P.sumi}" stroke-width="1"/>
      <path d="M64 64q-3-8-1-14M63 57l-4-3M64 64q3-8 9-11M69 56l1-5" stroke="${P.bark}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="67.5" cy="64.6" r=".9" fill="${P.sumi}"/>
      <circle cx="42" cy="81" r="1.2" fill="${P.washi}"/><circle cx="48" cy="79" r="1.2" fill="${P.washi}"/><circle cx="54" cy="81" r="1.2" fill="${P.washi}"/><circle cx="45" cy="85" r="1" fill="${P.washi}"/><circle cx="51" cy="84" r="1" fill="${P.washi}"/>`;
  }
  // the tusse, a small troll of the Norwegian wood, keeping its fairy ring of mushrooms
  const shroom = (x, y, w) => `<path d="M${x - w * .16} ${y}h${w * .32}v${w * .45}h-${w * .32}z" fill="${P.birch}" stroke="${P.sumi}" stroke-width=".8"/><path d="M${x - w / 2} ${y + 1}q${w / 2}-${w * .7} ${w} 0z" fill="${P.beni}" stroke="${P.sumi}" stroke-width=".9"/><circle cx="${x - w * .15}" cy="${y - w * .16}" r="${w * .06}" fill="${P.washi}"/>`;
  return `<ellipse cx="50" cy="100" rx="30" ry="6" fill="${P.moss}" stroke="${P.sumi}" stroke-width="1"/>
    ${shroom(26, 94, 11)}${shroom(74, 94, 10)}${shroom(34, 100, 8)}${shroom(67, 101, 8)}
    <path d="M36 98q-2-20 14-22q16 2 14 22z" fill="#4F6B4A" stroke="${P.sumi}" stroke-width="1.1"/>
    <ellipse cx="50" cy="68" rx="10" ry="9" fill="#8C9F7A" stroke="${P.sumi}" stroke-width="1.1"/>
    <path d="M38 64q12-18 24 0z" fill="${P.birch}" stroke="${P.sumi}" stroke-width="1"/><circle cx="45" cy="59" r="1.2" fill="${P.sumi}"/><circle cx="54" cy="58" r="1" fill="${P.sumi}"/>
    <ellipse cx="51" cy="71" rx="3.6" ry="2.8" fill="#B07A5A" stroke="${P.sumi}" stroke-width=".7"/>
    <circle cx="46" cy="67" r="1" fill="${P.sumi}"/><circle cx="55" cy="67" r="1" fill="${P.sumi}"/>
    <path d="M46 75q4 3 8 0" stroke="${P.sumi}" stroke-width=".8" fill="none"/>
    <circle cx="30" cy="62" r="1.3" fill="${P.gold}"/><circle cx="70" cy="56" r="1.1" fill="${P.gold}"/><circle cx="74" cy="72" r=".9" fill="${P.gold}"/>`;
}

const COURT_NAME = { J: 'Kitsune', Q: 'Tsuru', K: 'Elg' };
const plate = (name, ink) => `<rect x="26" y="114" width="48" height="13" rx="2" fill="${P.washi}" stroke="${ink}" stroke-width="1"/><text x="50" y="123.6" text-anchor="middle" font-size="8.4" letter-spacing="1.4" font-family="Inter,system-ui,sans-serif" font-weight="700" fill="${ink}">${name.toUpperCase()}</text>`;
let uid = 0;
// A card face, 100 × 140. `small` drops the inner detail that would be lost at hand size.
export function cardSVG(c, { cls = '', title = true, hidden = false } = {}) {
  const r = c[0], s = c[1], S = SUIT[s], id = 'c' + (++uid), n = '123456789T'.indexOf(r) + 1;
  const face = r === 'J' || r === 'Q' || r === 'K';
  let art;
  // court art sits a little in and down, so the corner index stays clear of antlers and wings
  if (face) art = `<rect x="27" y="30" width="62" height="84" rx="4" fill="${S.sky}" opacity=".22"/><g transform="translate(57 74) scale(.8) translate(-50 -72)">${court(r, s)}</g>${plate(COURT_NAME[r], S.ink)}`;
  else if (r === 'A') art = `<circle cx="54" cy="76" r="31" fill="${S.sky}" opacity=".18"/><circle cx="54" cy="76" r="33" fill="none" stroke="${P.gold}" stroke-width="1.2"/><g transform="translate(54 76) scale(.86) translate(-50 -76)">${ace(s)}</g>${plate(ACE_NAME[s], S.ink)}`;
  else {
    let dots = ''; const w = Math.min(n, 5), rows = Math.ceil(n / 5);
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 5), inRow = row === rows - 1 ? n - row * 5 : 5, col = i % 5; dots += pip(s, 50 - inRow * 6 + col * 12 + 1, 106 + row * 12, 9, S.ink); }
    void w; art = motif(s, false) + dots;
  }
  return `<svg class="pcard ${cls}" viewBox="0 0 100 140" ${hidden ? 'aria-hidden="true"' : `role="img" aria-label="${cardName(c)}"`}>${title && !hidden ? `<title>${cardName(c)}</title>` : ''}
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.sky}" stop-opacity=".75"/><stop offset=".42" stop-color="${S.sky}" stop-opacity="0"/></linearGradient>
      <pattern id="${id}w" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M2 3l6 1M10 10l5-1M3 12l3 2M12 2l2 3" stroke="${P.bark}" stroke-opacity=".12" stroke-width=".6" stroke-linecap="round"/></pattern></defs>
    <rect x="1" y="1" width="98" height="138" rx="9" fill="${P.washi}" stroke="${P.sumi}" stroke-opacity=".35"/>
    <rect x="1" y="1" width="98" height="138" rx="9" fill="url(#${id}w)"/>
    <rect x="1" y="1" width="98" height="138" rx="9" fill="url(#${id})"/>
    ${WAVES}${sparkle4(86, 18, 4.6)}
    <rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="${S.ink}" stroke-opacity=".45" stroke-width=".9"/>
    ${art}
    <text x="9" y="30" font-size="27" font-family="'Cormorant Garamond',Georgia,serif" font-weight="600" fill="${S.ink}">${rankLabel(c)}</text>
    ${pip(s, 10, 35, 14, S.ink)}
  </svg>`;
}

// the sea along every face's foot, and one star in its sky: the board's two worlds on each card
const WAVES = (() => { let d = ''; for (let x = 10; x < 90; x += 8) d += `M${x} 132.5a4 4 0 0 1 8 0`; return `<path d="${d}" stroke="#2F6F7E" stroke-opacity=".55" stroke-width=".9" fill="none"/>`; })();
function sparkle4(x, y, s) { return `<path d="M${x} ${y - s}L${x + s * .24} ${y - s * .24}L${x + s} ${y}L${x + s * .24} ${y + s * .24}L${x} ${y + s}L${x - s * .24} ${y + s * .24}L${x - s} ${y}L${x - s * .24} ${y - s * .24}z" fill="${P.gold}"/>`; }

// the back: a whirlpool of stars over woodblock waves, the same sea as the board
export function backSVG(cls = '') {
  const id = 'b' + (++uid);
  let waves = '';
  for (let row = 0; row < 6; row++) for (let i = -1; i < 6; i++) {
    const cx = 10 + i * 20 + (row % 2) * 10, cy = 86 + row * 10;
    waves += `<g transform="translate(${cx} ${cy})"><path d="M-10 0a10 10 0 0 1 20 0z" fill="${P.indigo}"/><path d="M-8 0a8 8 0 0 1 16 0M-5.5 0a5.5 5.5 0 0 1 11 0M-3 0a3 3 0 0 1 6 0" stroke="${P.foam}" stroke-opacity=".55" stroke-width=".8" fill="none"/></g>`;
  }
  let spiral = 'M50 52'; for (let t = 0; t <= 14; t += 0.25) { const rr = 2 + t * 2.1; spiral += `L${(50 + rr * Math.cos(t)).toFixed(1)} ${(52 + rr * Math.sin(t) * .8).toFixed(1)}`; }
  return `<svg class="pcard back ${cls}" viewBox="0 0 100 140" aria-hidden="true">
    <defs><clipPath id="${id}"><rect x="6" y="6" width="88" height="128" rx="6"/></clipPath><radialGradient id="${id}g" cx=".5" cy=".37" r=".6"><stop offset="0" stop-color="${P.sea}"/><stop offset="1" stop-color="${P.night}"/></radialGradient></defs>
    <rect x="1" y="1" width="98" height="138" rx="9" fill="${P.night}" stroke="${P.gold}" stroke-opacity=".7"/>
    <g clip-path="url(#${id})"><rect x="0" y="0" width="100" height="140" fill="url(#${id}g)"/>
      <path d="${spiral}" stroke="${P.foam}" stroke-opacity=".55" stroke-width="1.1" fill="none"/>
      <circle cx="50" cy="52" r="3.4" fill="${P.gold}"/>
      <circle cx="18" cy="20" r=".9" fill="${P.gold}"/><circle cx="82" cy="18" r="1.1" fill="${P.gold}"/><circle cx="78" cy="58" r=".8" fill="${P.foam}"/><circle cx="20" cy="62" r=".8" fill="${P.foam}"/><circle cx="66" cy="30" r=".6" fill="${P.foam}"/>
      ${waves}</g>
    <rect x="6" y="6" width="88" height="128" rx="6" fill="none" stroke="${P.gold}" stroke-opacity=".8" stroke-width="1"/>
  </svg>`;
}

// ---------- the board: a whirlpool that is also a galaxy ----------
// Two arms spiral in from the open sea to the moon at the centre, one for each of you.
// Holes sit in fives along each arm; the 121st is the moon itself, where the arms meet.
export function boardGeometry() {
  const C = 180, R0 = 164, RMIN = 38, b = 5.75, TH = (R0 - RMIN) / b;
  const arm = (phase) => {
    const pts = [], len = [0];
    for (let t = 0; t <= TH + 1e-9; t += 0.02) { const r = R0 - b * t, a = t + phase; pts.push([C + r * Math.cos(a), C + r * Math.sin(a)]); }
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = (d) => { // point at arc length d
      let lo = 0, hi = len.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] < d) lo = m; else hi = m; }
      const f = (d - len[lo]) / ((len[hi] - len[lo]) || 1); return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f];
    };
    // hole k (0 = start, 1..120) at arc length; an extra gap after every fifth hole
    const total = len[len.length - 1], gap = 0.55, unit = (total - 8) / (120 + 23 * gap);
    const dist = (k) => (k <= 0 ? 0 : 8 + (k - 1) * unit + Math.floor((k - 1) / 5) * gap * unit);
    return { pts, len, at, dist, total };
  };
  const A = arm(0), B = arm(Math.PI);
  return { C, A, B, hole: (lane, k) => (k >= 121 ? [C, C] : (lane === 'a' ? A : B).at(lane === 'a' ? A.dist(k) : B.dist(k))) };
}

export function boardSVG(geo, lanes, labels = {}) {
  // lanes: { a: colour, b: colour }, in the order a then b
  const { C, A, B } = geo, poly = (arm) => 'M' + arm.pts.filter((_, i) => i % 3 === 0).map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let stars = ''; for (let i = 0; i < 70; i++) { const x = rnd() * 360, y = rnd() * 220, r = rnd() < .85 ? .5 + rnd() * .7 : 1.3; stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${rnd() < .3 ? P.gold : P.foam}" opacity="${(.4 + rnd() * .6).toFixed(2)}"/>`; }
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lab = (t, x, y, anchor, col) => (t ? `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="11" font-family="Inter,system-ui,sans-serif" font-weight="700" fill="${col}" paint-order="stroke" stroke="${P.night}" stroke-width="3">${esc(t)}</text>` : '');
  const sparkle = (x, y, s) => `<path d="M${x} ${y - s}L${x + s * .22} ${y - s * .22}L${x + s} ${y}L${x + s * .22} ${y + s * .22}L${x} ${y + s}L${x - s * .22} ${y + s * .22}L${x - s} ${y}L${x - s * .22} ${y - s * .22}z" fill="${P.gold}"/>`;
  // woodblock waves rising in the lower half of the board
  let sea = '';
  for (let row = 0; row < 9; row++) for (let i = -1; i < 14; i++) {
    const cx = i * 28 + (row % 2) * 14, cy = 222 + row * 16;
    sea += `<g transform="translate(${cx} ${cy})"><path d="M-14 0a14 14 0 0 1 28 0z" fill="${row % 3 === 0 ? P.indigo : P.prussian}"/><path d="M-11 0a11 11 0 0 1 22 0M-7.5 0a7.5 7.5 0 0 1 15 0M-4 0a4 4 0 0 1 8 0" stroke="${P.foam}" stroke-opacity="${(.18 + row * .03).toFixed(2)}" stroke-width=".9" fill="none"/></g>`;
  }
  const holes = (lane, arm) => { let h = ''; for (let k = 0; k <= 120; k++) { const [x, y] = arm.at(arm.dist(k)); h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k % 5 === 0 && k ? 2.6 : 2.1}" fill="${P.night}" stroke="${lanes[lane]}" stroke-opacity="${k ? .55 : .9}" stroke-width="${k ? .8 : 1.4}"/>`; } return h; };
  let marks = ''; for (const k of [30, 60, 90]) for (const [lane, arm] of [['a', A], ['b', B]]) { const [x, y] = arm.at(arm.dist(k)), [x2, y2] = arm.at(arm.dist(k) + 1); const dx = x - C, dy = y - C, d = Math.hypot(dx, dy); void x2; void y2; marks += `<text x="${(x + dx / d * 11).toFixed(1)}" y="${(y + dy / d * 11 + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-family="Inter,system-ui,sans-serif" font-weight="700" fill="${P.foam}" opacity=".7">${k}</text>`; }
  return `<svg class="board" viewBox="0 0 360 360" role="img" aria-label="The cribbage board">
    <defs>
      <radialGradient id="bsky" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#3D5D8A"/><stop offset=".35" stop-color="${P.indigo}"/><stop offset="1" stop-color="${P.night}"/></radialGradient>
      <radialGradient id="bmoon" cx=".42" cy=".4" r=".7"><stop offset="0" stop-color="#FFF8E4"/><stop offset=".6" stop-color="${P.gold}"/><stop offset="1" stop-color="#B8934A"/></radialGradient>
      <radialGradient id="bglow"><stop offset="0" stop-color="${P.gold}" stop-opacity=".5"/><stop offset="1" stop-color="${P.gold}" stop-opacity="0"/></radialGradient>
      <linearGradient id="bseafade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>
      <mask id="bseamask" maskContentUnits="userSpaceOnUse"><rect y="206" width="360" height="154" fill="url(#bseafade)"/></mask>
      <clipPath id="bclip"><rect width="360" height="360" rx="26"/></clipPath>
      <radialGradient id="peg-mine" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${P.mine}"/><stop offset="1" stop-color="#5D7FB4"/></radialGradient>
      <radialGradient id="peg-theirs" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="${P.theirs}"/><stop offset="1" stop-color="#B8934A"/></radialGradient>
      <radialGradient id="peg-halo"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <g clip-path="url(#bclip)">
      <rect width="360" height="360" fill="url(#bsky)"/>${stars}
      <g mask="url(#bseamask)">${sea}</g>
      <path d="${poly(A)}" stroke="${lanes.a}" stroke-opacity=".3" stroke-width="15" fill="none" stroke-linecap="round"/>
      <path d="${poly(B)}" stroke="${lanes.b}" stroke-opacity=".3" stroke-width="15" fill="none" stroke-linecap="round"/>
      <path d="${poly(A)}" stroke="${P.foam}" stroke-opacity=".35" stroke-width=".7" fill="none" stroke-dasharray="1 5"/>
      <path d="${poly(B)}" stroke="${P.foam}" stroke-opacity=".35" stroke-width=".7" fill="none" stroke-dasharray="1 5"/>
      ${sparkle(40, 36, 5)}${sparkle(318, 58, 4)}${sparkle(300, 300, 3.5)}${sparkle(62, 320, 3)}
      <circle cx="${C}" cy="${C}" r="40" fill="url(#bglow)"/>
      <circle cx="${C}" cy="${C}" r="15" fill="url(#bmoon)"/><circle cx="${C + 4}" cy="${C - 3}" r="2.2" fill="#C9A55E" opacity=".5"/><circle cx="${C - 5}" cy="${C + 4}" r="1.6" fill="#C9A55E" opacity=".45"/>
      ${holes('a', A)}${holes('b', B)}${marks}
      ${lab(labels.a, 354, 166, 'end', lanes.a)}${lab(labels.b, 6, 202, 'start', lanes.b)}
      <g class="pegs"></g>
    </g>
    <rect x=".5" y=".5" width="359" height="359" rx="26" fill="none" stroke="${P.gold}" stroke-opacity=".55"/>
  </svg>`;
}
