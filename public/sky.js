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
    { deg: 0, name: 'conjunct', verb: 'meeting and blending', invite: 'Notice where you two are blending, and where each of you still needs your own room.' },
    { deg: 60, name: 'sextile', verb: 'opening a gentle door to each other', invite: 'Say yes to one small thing the other suggests today.' },
    { deg: 90, name: 'square', verb: 'pressing on each other, asking for effort', invite: 'If something chafes today, name it gently, then reach for each other\'s hand.' },
    { deg: 120, name: 'trine', verb: 'flowing together easily', invite: 'A good day to let it be easy between you.' },
    { deg: 180, name: 'opposite', verb: 'facing each other, asking for balance', invite: 'Try trading places: say what you think the other is feeling, then ask.' }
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
  function day(d, natal) {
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
    const rest = tr.filter((x) => x.kind !== 'moon').sort((x, y) => rank[x.kind] - rank[y.kind] || (x.orb || 0) - (y.orb || 0));
    return { moon, visible, transits: [moonLine, ...rest.slice(0, 3)], eclipse: eclipseOn(d) };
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
  const api = { day, quarters, phaseName, SIGNS, GLYPH };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.OurSky = api;
})(typeof window !== 'undefined' ? window : globalThis);
