// Our days: the sky. Astronomy (moon phase, visible planets, eclipses) from astronomy-engine
// (MIT, Don Cross), computed on the phone. Astrological readings are a belief tradition,
// cited from its own texts and labelled so in the app; they are not offered as fact.
(function (root) {
  const A = root.Astronomy || (typeof require === 'function' ? require('astronomy-engine') : null);
  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const ELEM = ['fire', 'earth', 'air', 'water'];
  const GLYPH = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄' };
  // Planet significations, after Ptolemy (Tetrabiblos, Book I) and Lilly (Christian Astrology, 1647, Book I)
  const MEANS = { Sun: 'the heart of the self', Moon: 'feeling', Mercury: 'words', Venus: 'love', Mars: 'desire', Jupiter: 'generosity', Saturn: 'commitment' };
  const ASPECTS = [
    { deg: 0, name: 'conjunct', verb: 'meeting and blending', invite: 'Notice where you two are blending, and where each of you still needs your own room.', always: 'Worth asking now and then: where do you two blend, and where does each of you still need your own room?' },
    { deg: 60, name: 'sextile', verb: 'opening a gentle door to each other', invite: 'Say yes to one small thing the other suggests today.', always: 'A door that opens when one of you knocks. Asking is the whole of it.' },
    { deg: 90, name: 'square', verb: 'pressing on each other, asking for effort', invite: 'If something chafes today, name it gently, then reach for each other\'s hand.', always: 'When this one chafes, name it gently, then reach for each other\'s hand.' },
    { deg: 120, name: 'trine', verb: 'flowing together easily', invite: 'A good day to let it be easy between you.', always: 'Something to lean on when other things are hard.' },
    { deg: 180, name: 'opposite', verb: 'facing each other, asking for balance', invite: 'Try trading places: say what you think the other is feeling, then ask.', always: 'When you are on opposite sides of something, try trading places: say what you think the other is feeling, then ask.' }
  ];
  const ELEM_MOON = {
    fire: 'feeling that runs warm and quick: play, courage, spontaneity',
    earth: 'feeling through the body: touch, food, rest',
    air: 'feeling through words and ideas: talk, curiosity, lightness',
    water: 'feeling that runs deep: tenderness, memory, intuition'
  };
  const RETRO = {
    Mercury: 'The tradition advises rereading, revisiting, and saying the important thing twice.',
    Venus: 'The tradition reads this as a time to look back over how you love, rather than to begin anew.',
    Mars: 'The tradition reads desire as turning inward: slower, deeper, more deliberate.'
  };
  const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const norm = (x) => ((x % 360) + 360) % 360;
  const lon = (body, t) => (body === 'Moon' ? A.EclipticGeoMoon(t).lon : body === 'Sun' ? A.SunPosition(t).elon : A.Ecliptic(A.GeoVector(body, t, true)).elon);
  const signOf = (l) => Math.floor(norm(l) / 30);
  const at = (d, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0);
  const an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const sep = (a, b) => { const x = Math.abs(norm(a - b)); return x > 180 ? 360 - x : x; };

  function phaseName(angle) {
    if (angle < 6 || angle > 354) return 'New moon';
    if (angle < 84) return 'Waxing crescent';
    if (angle < 96) return 'First quarter';
    if (angle < 174) return 'Waxing gibbous';
    if (angle < 186) return 'Full moon';
    if (angle < 264) return 'Waning gibbous';
    if (angle < 276) return 'Last quarter';
    return 'Waning crescent';
  }

  // natal: [{who:'a'|'b', pos:"Ben's" | 'your', md:'MM-DD'}]
  function day(d, natal, extra) {
    const noon = at(d, 12), eve = at(d, 21), mid0 = at(d, 0), mid1 = at(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), 0);
    const angle = A.MoonPhase(eve), illum = A.Illumination('Moon', eve).phase_fraction;
    const mSign = signOf(lon('Moon', eve));
    const moon = { angle, illum, name: phaseName(angle), sign: SIGNS[mSign], element: ELEM[mSign % 4], waxing: angle < 180 };

    // what you can see: planets far enough from the Sun, at dusk or dawn
    const visible = [];
    for (const b of ['Venus', 'Jupiter', 'Mars', 'Saturn', 'Mercury']) {
      const e = A.Elongation(b, eve), min = b === 'Mercury' ? 18 : 15;
      if (e.elongation < min) continue;
      const where = e.elongation > 150 ? 'up all night, rising around sunset' : e.visibility === 'evening' ? (e.elongation < 90 ? 'after sunset, in the west' : 'in the evening sky') : (e.elongation < 90 ? 'before dawn, in the east' : 'in the early-morning sky');
      visible.push({ body: b, where });
    }

    const tr = [];
    tr.push({ kind: 'moon', title: `Moon in ${moon.sign}`, text: `${an(moon.element).replace(/^a/, 'A')} sign. The tradition reads ${an(moon.element)} Moon as ${ELEM_MOON[moon.element]}.` });
    // ingresses today (planets other than the Moon)
    for (const b of PLANETS) {
      if (b === 'Moon') continue;
      const s0 = signOf(lon(b, mid0)), s1 = signOf(lon(b, mid1));
      if (s0 !== s1) tr.push({ kind: 'ingress', title: `${b} enters ${SIGNS[s1]}`, text: `In the tradition, ${MEANS[b]} takes on ${an(ELEM[s1 % 4])} colour for the weeks ahead.` });
    }
    // stations and retrogrades (Mercury, Venus, Mars)
    for (const b of ['Mercury', 'Venus', 'Mars']) {
      const l0 = lon(b, at(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), 12)), l1 = lon(b, noon), l2 = lon(b, at(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), 12));
      const v1 = norm(l1 - l0 + 180) - 180, v2 = norm(l2 - l1 + 180) - 180;
      if (v1 >= 0 && v2 < 0) tr.push({ kind: 'station', title: `${b} turns retrograde`, text: RETRO[b] });
      else if (v1 < 0 && v2 >= 0) tr.push({ kind: 'station', title: `${b} turns direct`, text: `The tradition reads ${MEANS[b]} as moving forward again.` });
      else if (v2 < 0) tr.push({ kind: 'retro', title: `${b} is retrograde`, text: RETRO[b] });
    }
    // close aspects between the planets (not the Moon, which aspects everything within days)
    const L = {}; for (const b of PLANETS) L[b] = lon(b, noon);
    const slow = PLANETS.filter((b) => b !== 'Moon');
    for (let i = 0; i < slow.length; i++) for (let j = i + 1; j < slow.length; j++) {
      const p = slow[i], q = slow[j], s = sep(L[p], L[q]);
      for (const asp of ASPECTS) {
        if (Math.abs(s - asp.deg) <= 1) { tr.push({ kind: 'aspect', title: `${p} ${asp.name} ${q}`, text: `The tradition reads this as ${MEANS[p]} and ${MEANS[q]} ${asp.verb}.`, invite: asp.invite, orb: Math.abs(s - asp.deg) }); }
      }
    }
    // transits to each person's birth Sun (from the birthday's day and month)
    for (const n of natal || []) {
      const [mm, dd] = n.md.split('-').map(Number);
      const sunL = lon('Sun', new Date(Date.UTC(d.getFullYear(), mm - 1, dd, 12)));
      for (const b of ['Moon', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Mercury']) {
        const s = sep(L[b], sunL);
        for (const asp of ASPECTS) {
          const orb = { Moon: 6, Mercury: 1.5, Venus: 1.5, Mars: 1, Jupiter: 0.6, Saturn: 0.6 }[b];
          if (asp.deg === 0 && b === 'Moon' ? s <= orb : (asp.deg !== 60 && Math.abs(s - asp.deg) <= orb)) {
            if (b === 'Moon' && asp.deg !== 0) continue;
            tr.push({ kind: 'natal', who: n.who, title: `${b} ${asp.name} ${n.pos} Sun`, text: `${n.pos.charAt(0).toUpperCase() + n.pos.slice(1)} Sun is in ${SIGNS[signOf(sunL)]}. The tradition reads ${b} ${asp.name} a birth Sun as ${MEANS[b]} ${asp.verb} with ${MEANS.Sun}.`, invite: asp.invite, orb: Math.abs(s - asp.deg) });
          }
        }
      }
    }
    const rank = { natal: 0, station: 1, ingress: 2, aspect: 3, moon: 4, retro: 5 };
    const moonLine = tr.find((x) => x.kind === 'moon');
    const rest = tr.filter((x) => x.kind !== 'moon').concat(extra || []).sort((x, y) => rank[x.kind] - rank[y.kind] || (x.orb || 0) - (y.orb || 0));
    return { moon, visible, transits: [moonLine, ...rest.slice(0, 4)], eclipse: eclipseOn(d) };
  }

  // eclipses: computed once per range and cached by local date key
  let ecl = null;
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function eclipses(from, to) {
    const out = {};
    let l = A.SearchLunarEclipse(from);
    while (l.peak.date < to) { out[key(l.peak.date)] = `${an(l.kind).replace(/^a/, 'A')} lunar eclipse, seen wherever the Moon is up at its peak.`; l = A.NextLunarEclipse(l.peak); }
    let s = A.SearchGlobalSolarEclipse(from);
    while (s.peak.date < to) { out[key(s.peak.date)] = `${an(s.kind).replace(/^a/, 'A')} solar eclipse, seen from a narrow part of the Earth.`; s = A.NextGlobalSolarEclipse(s.peak); }
    return out;
  }
  function eclipseOn(d) {
    if (!ecl) { const f = new Date(d.getFullYear(), d.getMonth() - 6, 1); ecl = { f, t: new Date(d.getFullYear() + 1, d.getMonth() + 6, 1), m: eclipses(f, new Date(d.getFullYear() + 1, d.getMonth() + 6, 1)) }; }
    return ecl.m[key(d)] || '';
  }
  // new and full moons (and quarters) by local date, for the calendar
  function quarters(from, to) {
    const out = {}; let q = A.SearchMoonQuarter(from);
    while (q.time.date < to) { out[key(q.time.date)] = ['new', 'first', 'full', 'last'][q.quarter]; q = A.NextMoonQuarter(q); }
    return out;
  }
  // ---------- birth charts (whole-sign houses, classical seven planets plus the angles) ----------
  const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  // House topics after the Hellenistic tradition (Vettius Valens, Anthology)
  const HOUSE = ['the body and the self', 'livelihood and resources', 'siblings, words and short journeys', 'home, roots and parents', 'pleasure, creativity and children', 'work, health and daily care', 'partnership and marriage', 'what passes between people, and endings', 'travel, study and the sacred', 'work in the world and reputation', 'friends, hopes and good fortune', 'solitude, retreat and what is hidden'];
  const ORD = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  const D2R = Math.PI / 180;
  // local wall time in an IANA zone -> UTC instant (uses the browser's historical zone data)
  function tzOffsetMs(ms, tz) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms;
  }
  function toUTC(date, time, tz) {
    const [y, m, d] = date.split('-').map(Number), [hh, mm] = (time || '12:00').split(':').map(Number);
    const wall = Date.UTC(y, m - 1, d, hh, mm);
    let t = wall - tzOffsetMs(wall, tz); t = wall - tzOffsetMs(t, tz);
    return new Date(t);
  }
  function angles(t, lat, lonE) {
    const ramc = norm(A.SiderealTime(t) * 15 + lonE) * D2R, eps = A.e_tilt(A.MakeTime(t)).tobl * D2R, ph = lat * D2R;
    const mc = norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) / D2R);
    const asc = norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(ph) * Math.sin(eps))) / D2R);
    return { asc, mc };
  }
  // birth: {date:'YYYY-MM-DD', time:'HH:MM'|'' , place:{lat, lon, tz, name}}
  function chart(birth) {
    if (!birth || !/^\d{4}-\d\d-\d\d$/.test(birth.date) || !birth.place) return null;
    const timeKnown = /^\d\d:\d\d$/.test(birth.time || '');
    const t = toUTC(birth.date, timeKnown ? birth.time : '12:00', birth.place.tz);
    return chartAt(t, birth.place.lat, birth.place.lon, timeKnown, birth.date);
  }
  function chartAt(t, lat, lonE, timeKnown, date) {
    const pts = {}; for (const b of PLANETS) pts[b] = lon(b, t);
    const c = { t, timeKnown, pts, date, lat, lon: lonE };
    if (timeKnown) { const an = angles(t, lat, lonE); pts.Ascendant = an.asc; pts.Midheaven = an.mc; c.ascSign = signOf(an.asc); }
    return c;
  }
  // ---- the tradition's grammar: dignity, sect, houses, aspects (Ptolemy, Tetrabiblos I.5-19; Lilly, Christian Astrology I) ----
  const DOM = { Sun: [4], Moon: [3], Mercury: [2, 5], Venus: [1, 6], Mars: [0, 7], Jupiter: [8, 11], Saturn: [9, 10] };
  const EXA = { Sun: 0, Moon: 1, Mercury: 5, Venus: 11, Mars: 9, Jupiter: 3, Saturn: 6 };
  const MODE = ['cardinal', 'fixed', 'mutable'];
  function dignity(p, l) {
    if (!DOM[p]) return null; const s = signOf(l);
    if (DOM[p].includes(s)) return 'domicile'; if (EXA[p] === s) return 'exaltation';
    if (DOM[p].some((x) => (x + 6) % 12 === s)) return 'detriment'; if ((EXA[p] + 6) % 12 === s) return 'fall';
    return null;
  }
  const houseOf = (c, l) => (c && c.timeKnown && c.ascSign != null ? ((signOf(l) - c.ascSign + 12) % 12) + 1 : null);
  // above the horizon when the Sun is between the Descendant and the Ascendant through the Midheaven
  // (a composite is midpoints, not a moment, so it has no day or night)
  const sect = (c) => (c && !c.midpoint && c.timeKnown && c.pts.Ascendant != null ? (norm(c.pts.Sun - c.pts.Ascendant) >= 180 ? 'day' : 'night') : null);
  function aspectsWithin(c, moonOk) {
    const ks = PLANETS.filter((k) => k !== 'Moon' || moonOk), out = [];
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const p = ks[i], q = ks[j], s = sep(c.pts[p], c.pts[q]), lim = p === 'Sun' || p === 'Moon' || q === 'Sun' || q === 'Moon' ? 8 : 6;
      for (const asp of ASPECTS) { const orb = Math.abs(s - asp.deg); if (orb <= lim) out.push({ a: p, b: q, aspect: asp.name, deg: asp.deg, orb, verb: asp.verb }); }
    }
    return out.sort((x, y) => x.orb - y.orb);
  }
  // triplicity rulers [by day, by night], as in Lilly's table (water: Mars by day and by night)
  const TRIP = { fire: ['Sun', 'Jupiter'], earth: ['Venus', 'Moon'], air: ['Saturn', 'Mercury'], water: ['Mars', 'Mars'] };
  const PTS = { domicile: 5, exaltation: 4, triplicity: 3, detriment: -5, fall: -4 };
  function fortitude(k, l, sectName) {
    const si = signOf(l), elem = ELEM[si % 4], parts = [];
    const d = dignity(k, l);
    if (d === 'domicile' || d === 'exaltation') parts.push([d, PTS[d]]);
    if (DOM[k].includes(si) && d !== 'domicile') parts.push(['domicile', 5]);
    if (EXA[k] === si && d !== 'exaltation') parts.push(['exaltation', 4]);
    const tr = TRIP[elem], isTrip = sectName ? tr[sectName === 'day' ? 0 : 1] === k : tr.includes(k);
    if (isTrip) parts.push(['triplicity', 3]);
    if (DOM[k].some((x) => (x + 6) % 12 === si)) parts.push(['detriment', -5]);
    if ((EXA[k] + 6) % 12 === si) parts.push(['fall', -4]);
    return { parts, score: parts.reduce((a, x) => a + x[1], 0), tripRuler: sectName ? tr[sectName === 'day' ? 0 : 1] : tr[0] === tr[1] ? tr[0] : tr.join(' or ') };
  }
  const ANG = (h) => (h ? ([1, 4, 7, 10].includes(h) ? 'angular' : [2, 5, 8, 11].includes(h) ? 'succedent' : 'cadent') : null);
  function patterns(c, asp) {
    const out = [], by = {};
    for (const k of PLANETS) (by[signOf(c.pts[k])] ??= []).push(k);
    for (const si in by) if (by[si].length >= 3) out.push({ kind: 'stellium', sign: SIGNS[si], planets: by[si] });
    const has = (a, b, n) => asp.some((x) => x.aspect === n && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
    const ks = PLANETS.filter((k) => asp.some((x) => x.a === k || x.b === k));
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) for (let k = j + 1; k < ks.length; k++) {
      const [a, b, d] = [ks[i], ks[j], ks[k]];
      if (has(a, b, 'trine') && has(b, d, 'trine') && has(a, d, 'trine')) out.push({ kind: 'grand trine', planets: [a, b, d] });
      for (const [x, y, z] of [[a, b, d], [a, d, b], [b, d, a]]) if (has(x, y, 'opposite') && has(x, z, 'square') && has(y, z, 'square')) out.push({ kind: 'T-square', planets: [x, y, z], apex: z });
    }
    return out;
  }
  function analyze(c) {
    if (!c) return null;
    const sc = sect(c);
    const pl = PLANETS.map((k) => { const si = signOf(c.pts[k]), h = houseOf(c, c.pts[k]), f = fortitude(k, c.pts[k], sc), pp = place(c.pts[k]); return { k, lon: c.pts[k], deg: pp.deg, min: pp.min, sign: SIGNS[si], si, elem: ELEM[si % 4], mode: MODE[si % 3], house: h, angularity: ANG(h), dignity: dignity(k, c.pts[k]), fort: f, ruler: RULER[si] }; });
    const count = (f) => { const o = {}; for (const p of pl) o[p[f]] = (o[p[f]] || 0) + 1; return o; };
    const aspects = aspectsWithin(c, c.timeKnown && !c.moonApprox).map((x) => Object.assign(x, { sep: sep(c.pts[x.a], c.pts[x.b]) }));
    const out = { planets: pl, elems: count('elem'), modes: count('mode'), sect: sc, aspects, patterns: patterns(c, aspects) };
    if (c.timeKnown && c.ascSign != null) {
      const r = RULER[c.ascSign]; out.asc = { sign: SIGNS[c.ascSign], elem: ELEM[c.ascSign % 4], mode: MODE[c.ascSign % 3] };
      out.ruler = Object.assign({ k: r }, pl.find((p) => p.k === r));
    }
    return out;
  }
  // Ptolemy, Tetrabiblos IV.5: lasting when the luminaries of the two nativities are in harmonious aspect (trine,
  // sextile), "even more when the husband's moon is in such aspect with the wife's sun". Aspects counted by sign.
  function luminaries(a, b) {
    if (!a || !b) return [];
    const kind = (x, y) => { const d = (signOf(y) - signOf(x) + 12) % 12, n = Math.min(d, 12 - d); return n === 4 ? 'trine' : n === 2 ? 'sextile' : n === 0 ? 'same sign' : n === 6 ? 'opposite' : n === 3 ? 'square' : 'no aspect (inconjunct)'; };
    const pairs = [['Sun', 'Sun'], ['Moon', 'Moon'], ['Sun', 'Moon'], ['Moon', 'Sun']];
    return pairs.map(([p, q]) => ({ a: p, b: q, kind: kind(a.pts[p], b.pts[q]), approx: (p === 'Moon' && !a.timeKnown) || (q === 'Moon' && !b.timeKnown) }));
  }
  // where one person's planets fall in the other's houses (whole sign)
  function overlay(from, into) {
    if (!from || !into || !into.timeKnown) return [];
    return ['Sun', 'Moon', 'Venus', 'Mars', 'Jupiter', 'Saturn'].filter((k) => k !== 'Moon' || from.timeKnown).map((k) => ({ k, house: houseOf(into, from.pts[k]) }));
  }
  const place = (l) => { const s = signOf(l), deg = norm(l) - s * 30; return { sign: SIGNS[s], deg: Math.floor(deg), min: Math.floor((deg % 1) * 60) }; };
  // annual profection: one sign per year of life, counted from the rising sign
  function profection(c, d) {
    if (!c || !c.timeKnown) return null;
    const [by, bm, bd] = c.date.split('-').map(Number);
    let age = d.getFullYear() - by; if (d.getMonth() + 1 < bm || (d.getMonth() + 1 === bm && d.getDate() < bd)) age--;
    if (age < 0) return null;
    const house = (age % 12) + 1, sign = (c.ascSign + age) % 12;
    const from = new Date(by + age, bm - 1, bd), to = new Date(by + age + 1, bm - 1, bd);
    return { age, house, houseName: `${ORD(house)} house`, topic: HOUSE[house - 1], sign: SIGNS[sign], lord: RULER[sign], from, to };
  }
  const MEANS2 = Object.assign({}, MEANS, { Ascendant: 'how each meets the world', Midheaven: 'the path in the world' });
  // synastry: one chart's points aspecting the other's
  function synastry(a, b) {
    if (!a || !b) return [];
    const use = (c) => Object.keys(c.pts).filter((k) => k !== 'Midheaven' && (k !== 'Moon' || c.timeKnown));
    const out = [];
    for (const p of use(a)) for (const q of use(b)) {
      const s = sep(a.pts[p], b.pts[q]), lum = ['Sun', 'Moon'].includes(p) || ['Sun', 'Moon'].includes(q);
      const orbMax = lum ? 6 : p === 'Ascendant' || q === 'Ascendant' ? 5 : 4;
      for (const asp of ASPECTS) {
        const orb = Math.abs(s - asp.deg); if (orb > orbMax) continue;
        const love = ['Venus', 'Mars', 'Moon', 'Sun', 'Ascendant'], w = orb - (love.includes(p) && love.includes(q) ? 1.5 : 0);
        out.push({ a: p, b: q, aspect: asp.name, orb, w, verb: asp.verb, always: asp.always });
      }
    }
    return out.sort((x, y) => x.w - y.w);
  }
  // composite: the midpoint of each pair of points, along the shorter arc
  function composite(a, b) {
    if (!a || !b) return null;
    const mid = (x, y) => { const d = norm(y - x); return norm(d > 180 ? x + (d - 360) / 2 : x + d / 2); };
    const pts = {}; for (const k of PLANETS) pts[k] = mid(a.pts[k], b.pts[k]);
    const c = { pts, midpoint: true, timeKnown: a.timeKnown && b.timeKnown, moonApprox: !(a.timeKnown && b.timeKnown) };
    if (c.timeKnown) { pts.Ascendant = mid(a.pts.Ascendant, b.pts.Ascendant); pts.Midheaven = mid(a.pts.Midheaven, b.pts.Midheaven); c.ascSign = signOf(pts.Ascendant); }
    return c;
  }
  // daily transits to full charts and to the composite; lords of the year rank first
  // targets: [{label:"your" | "Ben's" | 'your composite', chart, lord}]
  function personal(d, targets) {
    const noon = at(d, 12), out = [];
    const T = {}; for (const b of PLANETS) T[b] = lon(b, noon);
    for (const g of targets) {
      if (!g.chart) continue;
      const pts = ['Sun', 'Venus', 'Mars'].concat(g.chart.timeKnown ? ['Moon', 'Ascendant'] : []);
      for (const tb of ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Moon']) for (const np of pts) {
        if (tb === 'Sun' && np === 'Sun' && !g.composite) continue; // the birthday itself
        const s = sep(T[tb], g.chart.pts[np]);
        for (const asp of ASPECTS) {
          if (tb === 'Moon' && asp.deg !== 0) continue;
          if (asp.deg === 60) continue;
          const lim = tb === 'Moon' ? 4 : ['Jupiter', 'Saturn'].includes(tb) ? 0.6 : 1, orb = Math.abs(s - asp.deg);
          if (orb > lim) continue;
          const isLord = g.lord === tb;
          out.push({ kind: 'natal', tb, np, g, aspect: asp.name, deg: asp.deg, verb: asp.verb, exact: orb, title: `${tb} ${asp.name} ${g.label} ${np}`, text: `The tradition reads this as ${MEANS[tb]} ${asp.verb} with ${MEANS2[np]}${g.composite ? ' in the chart you make together' : ''}.${isLord ? ` ${tb} rules ${g.label === 'your' ? 'your' : g.label} year.` : ''}`, invite: asp.invite, orb: orb - (isLord ? 2 : 0) - (g.composite ? 0.5 : 0) });
        }
      }
    }
    return out.sort((x, y) => x.orb - y.orb);
  }
  // The day's transit for the two of you, for n days from a start date ('YYYY-MM-DD'). It must touch a point that matters:
  //   in a birth chart: the Sun or Moon, the rising degree, the lord of the year (annual profection), the chart's
  //   ruler, or its strongest planet by sign; in the composite: its Sun, Moon, rising degree, ruler or Venus.
  // The whole run is planned at once, so the big days are kept for what peaks on them:
  //   1. Mars and everything slower, and new and full Moons on a key point, are booked first, heaviest first, on the
  //      day they are exact (or closest). When two want one day, the lighter takes a neighbour while still within 1°.
  //   2. The days left take the strongest exact Sun, Mercury or Venus transit, or a slower one still within 1°.
  //   3. The Moon's own transits, which last hours, are used only when a day has nothing else; then a standing
  //      link between the two birth charts.
  // Uranus, Neptune and Pluto count only to a Sun, Moon or rising degree. Sextiles and the Midheaven are left out.
  // One clock for both phones: a day runs 05:00 to 05:00 UTC wherever each phone is, so the list never differs.
  const CLOCK = 5, DAY = 864e5, OUTER = ['Uranus', 'Neptune', 'Pluto'], MOVERS = PLANETS.concat(OUTER), SLOW = ['Jupiter', 'Saturn', ...OUTER];
  const HEFT = { Saturn: 4, Jupiter: 4, Uranus: 3.5, Neptune: 3.5, Pluto: 3.5, Mars: 3, Sun: 2, Venus: 2, Mercury: 1.5, Moon: 0 };
  const ASPW = { conjunct: 1.5, opposite: 1, square: 1, trine: 0.5 };
  function keyPoints(c, lord, comp) {
    const A = analyze(c), out = {}, add = (k, why, w) => { if (c.pts[k] == null || (k === 'Moon' && !c.timeKnown)) return; const o = (out[k] ??= { why: [], w: 0 }); o.why.push(why); o.w = Math.max(o.w, w) + (o.w ? 1 : 0); };
    if (lord) add(lord, 'lord', 4);
    add('Sun', 'light', 3.5); add('Moon', 'light', 3.5); add('Ascendant', 'rising', 2);
    if (A.ruler) add(A.ruler.k, 'ruler', 3);
    if (comp) add('Venus', 'love', 2.5);
    else {
      const r = A.planets.filter((p) => p.k !== 'Moon' || c.timeKnown).sort((x, y) => y.fort.score - x.fort.score);
      if (r[0] && r[0].fort.score > 0) add(r[0].k, r[1] && r[1].fort.score === r[0].fort.score ? 'strongtie' : 'strong', 2.5);
    }
    return out;
  }
  const off = (x, y) => { const d = norm(x - y); return d > 180 ? d - 360 : d; };
  const PERSONAL = ['Sun', 'Moon', 'Venus', 'Mars', 'Ascendant'];
  function plan(startKey, n, people, comp) {
    const [Y, M, D] = startKey.split('-').map(Number), t0 = Date.UTC(Y, M - 1, D, CLOCK), begin = (i) => new Date(t0 + i * DAY), noonOf = (i) => new Date(Y, M - 1, D + i, 12);
    const T = []; for (let i = 0; i <= n; i++) { T[i] = {}; for (const b of MOVERS) T[i][b] = lon(b, begin(i)); }
    const links = people.length === 2 ? synastry(people[0].chart, people[1].chart).filter((x) => x.orb <= 3 && x.aspect !== 'sextile' && (PERSONAL.includes(x.a) || PERSONAL.includes(x.b))) : [];
    const lordsOn = (i) => people.map((p) => { const f = profection(p.chart, noonOf(i)); return f && f.lord; });
    const days = []; for (let i = 0; i < n; i++) {
      const lords = lordsOn(i), same = i && days[i - 1].lords.join() === lords.join();
      const G = people.map((p, j) => ({ who: p.who, chart: p.chart, lord: lords[j] })); if (comp) G.push({ who: 'us', chart: comp, lord: null });
      days.push({ lords, G, kp: same ? days[i - 1].kp : G.map((g) => keyPoints(g.chart, g.lord, g.who === 'us')) });
    }
    // does the moving planet also reach the other end of a close contact between the two charts?
    const linkOf = (who, np, here) => {
      const m = people.findIndex((p) => p.who === who); if (m < 0) return null;
      for (const l of links) {
        const [mine, oth] = m === 0 ? [l.a, l.b] : [l.b, l.a]; if (mine !== np) continue;
        if (ASPECTS.some((q) => q.deg !== 60 && Math.abs(sep(here, people[1 - m].chart.pts[oth]) - q.deg) <= 1.5)) return { who: people[1 - m].who, k: oth, aspect: l.aspect, orb: l.orb };
      }
      return null;
    };
    const make = (i, gi, np, tb, aspect, goal, here, more) => {
      const { lords, G, kp } = days[i], g = G[gi], k = kp[gi][np], moved = people.filter((p, j) => lords[j] === tb && (g.who === 'us' || p.who === g.who)).map((p) => p.who), link = linkOf(g.who, np, here);
      return { tb, np, aspect, who: g.who, why: k.why, moved, link, goal, timed: g.chart.timeKnown, id: [tb, aspect, g.who, np].join(' '), pt: g.who + np,
        weight: k.w + (HEFT[tb] ?? 0) + (ASPW[aspect] ?? 0) + (moved.length ? 2 : 0) + (link ? 1.5 : 0) + (tb === np && aspect === 'conjunct' && g.who !== 'us' ? 2 : 0), ...more };
    };
    const daily = Array.from({ length: n }, () => []), moon = Array.from({ length: n }, () => []), peaks = [], runs = {};
    for (let i = 0; i < n; i++) days[i].G.forEach((g, gi) => {
      for (const np in days[i].kp[gi]) for (const tb of MOVERS) {
        if (OUTER.includes(tb) && !['Sun', 'Moon', 'Ascendant'].includes(np)) continue;
        for (const asp of ASPECTS) {
          if (asp.name === 'sextile') continue;
          for (const side of asp.deg === 0 || asp.deg === 180 ? [1] : [1, -1]) {
            const goal = norm(g.chart.pts[np] + side * asp.deg), y = off(T[i][tb], goal), z = off(T[i + 1][tb], goal);
            if (Math.abs(y) > 20 || Math.abs(z) > 20) continue;
            const exact = y !== z && ((y <= 0 && z > 0) || (y >= 0 && z < 0)), orb = Math.abs(y + z) / 2; if (!exact && (tb === 'Moon' || orb > 1)) continue;
            const f = exact ? y / (y - z) : 0.5, h = make(i, gi, np, tb, asp.name, goal, T[i][tb] + f * off(T[i + 1][tb], T[i][tb]), { day: i, exact, orb, peak: exact ? t0 + (i + f) * DAY : null });
            if (tb === 'Moon') { h.peakDay = i; h.peakExact = true; moon[i].push(h); continue; }
            daily[i].push(h); (runs[h.id + side] ??= []).push(h);
          }
        }
      }
    });
    // each stretch within orb has its peaks: the exact days, or failing those the closest day
    const near = (h) => t0 + (h.day + 0.5) * DAY;
    for (const k in runs) {
      const spans = []; for (const h of runs[k]) { const s = spans[spans.length - 1]; if (s && h.day - s[s.length - 1].day <= 1) s.push(h); else spans.push([h]); }
      for (const s of spans) {
        const ex = s.filter((h) => h.exact), best = s.reduce((a, b) => (b.orb < a.orb ? b : a)), top = ex.length ? ex : [best];
        // closest only because the run begins or ends there: it has no peak to point to
        const edge = !ex.length && ((best.day === 0 && s[0].day === 0) || (best.day === n - 1));
        for (const h of s) { const q = top.reduce((a, b) => (Math.abs(b.day - h.day) < Math.abs(a.day - h.day) ? b : a)); h.peakDay = q.day; h.peakExact = q.exact; h.edge = edge; if (!h.exact) h.peak = q.peak || near(q); h.span = s; }
        if (s[0].tb === 'Mars' || SLOW.includes(s[0].tb)) top.forEach((h, x) => { if (!x || h.day - top[x - 1].day > 5) peaks.push(h); });
      }
    }
    // new and full Moons on a key point, within 2° (4° for an eclipse)
    { const end = begin(n), ecs = []; let l = A.SearchLunarEclipse(begin(-1)); while (l.peak.date < begin(n + 1)) { ecs.push([l.peak.date.getTime(), l.kind]); l = A.NextLunarEclipse(l.peak); }
      let e = A.SearchGlobalSolarEclipse(begin(-1)); while (e.peak.date < begin(n + 1)) { ecs.push([e.peak.date.getTime(), e.kind]); e = A.NextGlobalSolarEclipse(e.peak); }
      for (let q = A.SearchMoonQuarter(begin(0)); q.time.date < end; q = A.NextMoonQuarter(q)) {
        if (q.quarter % 2) continue; const t = q.time.date.getTime(), i = Math.floor((t - t0) / DAY), at0 = lon('Moon', q.time.date), ec = ecs.find((x) => Math.abs(x[0] - t) < DAY / 2);
        if (i < 0 || i >= n) continue;
        days[i].G.forEach((g, gi) => { for (const np in days[i].kp[gi]) for (const aspect of q.quarter ? ['conjunct', 'opposite'] : ['conjunct']) {
          const goal = norm(g.chart.pts[np] + (aspect === 'opposite' ? 180 : 0)), orb = Math.abs(off(at0, goal)); if (orb > (ec ? 4 : 2)) continue;
          const h = make(i, gi, np, q.quarter ? 'Full Moon' : 'New Moon', aspect, goal, at0, { day: i, exact: true, orb, peak: t, peakDay: i, peakExact: true, lunation: true, eclipse: ec ? ec[1] : '' }); h.weight += (ec ? 4.5 : 2.5) - orb / 2; h.span = [h]; peaks.push(h);
        } });
      } }
    const out = Array(n).fill(null), gap = (i, f) => { let m = 99; out.forEach((h, j) => { if (h && j !== i && f(h)) m = Math.min(m, Math.abs(j - i)); }); return m; };
    peaks.sort((a, b) => b.weight + (b.exact ? 1 : -b.orb) - a.weight - (a.exact ? 1 : -a.orb) || a.peak - b.peak || (a.id < b.id ? -1 : 1));
    for (const big of [(h) => SLOW.includes(h.tb) || h.lunation, (h) => h.tb === 'Mars']) for (const p of peaks.filter(big)) {
      const reach = p.lunation ? 0 : !p.exact ? 8 : p.tb === 'Mars' ? 1 : 3;
      const spot = p.span.filter((h) => Math.abs(h.day - p.day) <= reach && !out[h.day] && gap(h.day, (x) => x.id === h.id) > 5).sort((a, b) => Math.abs(a.day - p.day) - Math.abs(b.day - p.day) || a.day - b.day)[0];
      if (spot) out[spot.day] = spot;
    }
    const tired = (i, h) => { const a = gap(i, (x) => x.pt === h.pt); return a <= 1 ? 2 : a <= 3 ? 1 : 0; }, fresh = (i, h) => gap(i, (x) => x.id === h.id) > (SLOW.includes(h.tb) ? 7 : 5) && out.filter((x) => x && x.id === h.id).length < 5;
    const pick = (i, l, rank) => l.filter((h) => fresh(i, h)).map((h) => [rank(h) - tired(i, h), h]).sort((a, b) => b[0] - a[0] || (a[1].peak || 0) - (b[1].peak || 0) || (a[1].id < b[1].id ? -1 : 1)).map((x) => x[1])[0];
    // exact quick transits first, strongest day first; then what is still within orb; then the Moon
    const free = () => out.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0);
    for (const i of free()) { const h = pick(i, daily[i].filter((x) => x.exact), (x) => x.weight); if (h) out[i] = h; }
    for (const i of free()) { const h = pick(i, daily[i], (x) => x.weight - x.orb) || pick(i, moon[i], (x) => x.weight); if (h) out[i] = h; }
    const close = links.slice(0, 5); for (const i of free()) if (close.length) { const l = close[i % close.length]; out[i] = { still: true, np: l.a, other: l.b, aspect: l.aspect, orb: l.orb, who: people[0].who, why: [] }; }
    // which pass this is, for a planet that turns back over the same degree; and what the birthday changes
    const seen = {}, series = (b) => (seen[b] ??= Array.from({ length: Math.ceil((n + 660) / 3) }, (_, x) => lon(b, begin(x * 3 - 330))));
    out.forEach((h, i) => {
      if (!h || h.still) return; delete h.span; delete h.weight;
      if (h.lunation) return;
      if (!['Sun', 'Moon'].includes(h.tb)) h.retro = off(T[i + 1][h.tb], T[i][h.tb]) < 0;
      if (h.peakExact && ['Mars', 'Jupiter', 'Saturn'].includes(h.tb)) {
        const c = [], L = series(h.tb); for (let x = 0; x + 1 < L.length; x++) { const y = off(L[x], h.goal), z = off(L[x + 1], h.goal); if (Math.abs(y) < 20 && Math.abs(z) < 20 && ((y <= 0 && z > 0) || (y >= 0 && z < 0))) c.push(t0 + (x * 3 - 330 + (3 * y) / (y - z)) * DAY); }
        if (c.length > 1) { const me = c.reduce((a, t, x) => (Math.abs(t - h.peak) < Math.abs(c[a] - h.peak) ? x : a), 0); if (Math.abs(c[me] - h.peak) < 3 * DAY) h.pass = [me + 1, c.length]; }
      }
      h.ret = h.tb === h.np && h.aspect === 'conjunct' && h.who !== 'us';
      if (h.ret && h.tb === 'Sun') { const f = profection(people.find((p) => p.who === h.who).chart, noonOf(i + 3)); h.newLord = f && f.lord; }
      if (h.why.includes('lord')) h.topic = profection(people.find((p) => p.who === h.who).chart, noonOf(i)).topic;
    });
    return out;
  }
  // with no charts yet: the sign the Moon is in
  function moonSign(d) { const si = signOf(lon('Moon', at(d, 12))); return { sign: SIGNS[si], elem: ELEM[si % 4], text: ELEM_MOON[ELEM[si % 4]] }; }
  const VERB = Object.fromEntries(ASPECTS.map((x) => [x.name, x.verb]));
  const api = { VERB, plan, moonSign, ELEM, signOf, TRIP, fortitude, patterns, day, quarters, phaseName, SIGNS, GLYPH, chart, profection, synastry, composite, analyze, luminaries, overlay, dignity, houseOf, personal, place, toUTC, angles, RULER, HOUSE, ORD, MEANS: MEANS2 };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.OurSky = api;
})(typeof window !== 'undefined' ? window : globalThis);
