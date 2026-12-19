// Sky checks against known events. The dates and times below were recalled from published
// almanacs, not looked up when this was written; they agree with astronomy-engine.
// Run: node scripts/test-sky.cjs
globalThis.Astronomy = require('astronomy-engine');
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
(async () => {
  await import('../public/sky.js'); const S = globalThis.OurSky, A = globalThis.Astronomy;
  ok(Math.abs(A.SunPosition(new Date('2026-12-21T20:50Z')).elon - 270) < 0.05, 'Sun at 270° at the December 2026 solstice (2026-12-21 20:50 UTC)');
  ok(S.phaseName(0) === 'New moon' && S.phaseName(180) === 'Full moon' && S.phaseName(90) === 'First quarter', 'phase names at the quarters');
  const q = S.quarters(new Date(2027, 0, 1), new Date(2027, 2, 1)), fulls = Object.keys(q).filter((k) => q[k] === 'full');
  ok(fulls.length === 2, 'two full moons in Jan-Feb 2027');
  const e = S.day(new Date(2027, 1, 20), []); ok(/lunar eclipse/.test(e.eclipse), 'penumbral lunar eclipse found on 2027-02-20');
  const e2 = S.day(new Date(2027, 1, 6), []); ok(/annular solar eclipse/.test(e2.eclipse), 'annular solar eclipse found on 2027-02-06');
  const m = S.day(new Date(2027, 1, 25), []); ok(m.transits.some((t) => t.title === 'Mars is retrograde'), 'Mars retrograde around its February 2027 opposition');
  const b = S.day(new Date(2026, 11, 29), [{ who: 'b', md: '12-29', pos: "Ben's" }]); ok(/Capricorn/.test(b.transits.find((t) => t.kind === 'natal').text), 'a Dec 29 birthday gives a Capricorn Sun');
  ok(b.transits.length <= 5 && b.transits[0].kind === 'moon', 'the Moon first, then at most four more');
  ok(!/\ba (air|earth|annular)\b/.test(JSON.stringify(S.day(new Date(2027, 1, 6), []))), 'articles read right (an air, an earth)');
  // birth charts
  ok(S.toUTC('1990-07-04', '12:00', 'America/New_York').toISOString() === '1990-07-04T16:00:00.000Z', 'summer birth in New York converts with daylight time (UTC-4)');
  ok(S.toUTC('1990-01-04', '12:00', 'America/New_York').toISOString() === '1990-01-04T17:00:00.000Z', 'winter birth in New York converts with standard time (UTC-5)');
  ok(S.toUTC('1990-07-04', '12:00', 'Asia/Kolkata').toISOString() === '1990-07-04T06:30:00.000Z', 'half-hour zone converts (UTC+5:30)');
  // the Ascendant must sit on the eastern horizon: an independent check through astronomy-engine's own horizon maths
  let worst = 0, east = true;
  for (const [iso, lat, lon] of [['1990-07-04T16:00Z', 44.48, -73.21], ['1985-12-29T03:15Z', 51.5, -0.13], ['2001-03-20T22:40Z', -33.87, 151.21], ['1975-09-09T09:05Z', 64.13, -21.9], ['1999-06-01T12:00Z', 0.5, 30]]) {
    const t = new Date(iso), { asc } = S.angles(t, lat, lon), eps = A.e_tilt(A.MakeTime(t)).tobl * Math.PI / 180, l = asc * Math.PI / 180;
    const ra = Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)) * 12 / Math.PI, dec = Math.asin(Math.sin(eps) * Math.sin(l)) * 180 / Math.PI;
    const h = A.Horizon(t, new A.Observer(lat, lon, 0), (ra + 24) % 24, dec, null);
    worst = Math.max(worst, Math.abs(h.altitude)); if (!(h.azimuth > 0 && h.azimuth < 180)) east = false;
  }
  ok(worst < 0.05 && east, `Ascendant lies on the eastern horizon at five places (worst altitude ${worst.toFixed(4)}°)`);
  const c = S.chart({ date: '1990-07-04', time: '12:00', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } });
  ok(c && c.timeKnown && c.pts.Sun > 101 && c.pts.Sun < 103 && Number.isInteger(c.ascSign), 'a full chart has the Sun in early Cancer and a rising sign');
  const nt = S.chart({ date: '1990-07-04', time: '', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } });
  ok(nt && !nt.timeKnown && nt.pts.Ascendant === undefined && S.profection(nt, new Date(2027, 0, 1)) === null, 'without a birth time there is no Ascendant and no profection');
  const p0 = S.profection(c, new Date(1990, 6, 4)), p36 = S.profection(c, new Date(2026, 6, 3)), p36b = S.profection(c, new Date(2026, 6, 4));
  ok(p0.house === 1 && p0.sign === S.SIGNS[c.ascSign], 'age 0 is a 1st-house year in the rising sign');
  ok(p36.age === 35 && p36.house === 12 && p36b.age === 36 && p36b.house === 1, 'the profection year turns on the birthday (35 -> 12th, 36 -> 1st)');
  const same = S.synastry(c, c); ok(same.length && same[0].orb < 1e-9 && same[0].aspect === 'conjunct', 'a chart against itself is all exact conjunctions');
  const cp = S.composite({ pts: { Sun: 350, Moon: 0, Mercury: 0, Venus: 0, Mars: 0, Jupiter: 0, Saturn: 0 }, timeKnown: false }, { pts: { Sun: 10, Moon: 0, Mercury: 0, Venus: 0, Mars: 0, Jupiter: 0, Saturn: 0 }, timeKnown: false });
  ok(Math.abs(cp.pts.Sun) < 1e-9 || Math.abs(cp.pts.Sun - 360) < 1e-9, 'composite takes the shorter-arc midpoint (350° and 10° -> 0°)');
  // the tradition's grammar (Ptolemy I.17 houses, I.19 exaltations; detriment and fall are the opposite signs)
  const dg = (k, sign) => S.dignity(k, S.SIGNS.indexOf(sign) * 30 + 15);
  ok(dg('Venus', 'Taurus') === 'domicile' && dg('Venus', 'Pisces') === 'exaltation' && dg('Venus', 'Scorpio') === 'detriment' && dg('Venus', 'Virgo') === 'fall' && dg('Venus', 'Leo') === null, 'Venus: home in Taurus, exalted in Pisces, detriment Scorpio, fall Virgo');
  ok(dg('Saturn', 'Aquarius') === 'domicile' && dg('Saturn', 'Libra') === 'exaltation' && dg('Saturn', 'Aries') === 'fall' && dg('Sun', 'Aquarius') === 'detriment', 'Saturn and the Sun read right');
  // sect: a noon birth is a day chart, a midnight birth a night chart
  const dayC = S.chart({ date: '1990-07-04', time: '12:00', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } }), nightC = S.chart({ date: '1990-07-04', time: '00:30', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } });
  ok(S.analyze(dayC).sect === 'day' && S.analyze(nightC).sect === 'night', 'sect: noon birth is a day chart, half past midnight a night chart');
  ok(S.analyze(dayC).planets.find((p) => p.k === 'Sun').house === S.houseOf(dayC, dayC.pts.Sun) && [9, 10, 11].includes(S.houseOf(dayC, dayC.pts.Sun)), 'a noon Sun sits high, in a 9th-11th whole-sign house');
  // a composite is midpoints, not a moment: no day or night, however the Sun sits
  const other = S.chart({ date: '1988-12-29', time: '05:15', place: { lat: 43.66, lon: -70.26, tz: 'America/New_York' } }), cmp = S.composite(dayC, other);
  ok(cmp.timeKnown && S.analyze(cmp).sect === null && S.analyze(cmp).ruler, 'a composite has a rising sign but is never called a day or night chart');
  // the day's transit: substantial, true to the sky, the same on both phones, and the big ones keep their day
  {
    const P = [{ who: 'a', chart: dayC }, { who: 'b', chart: other }], from = '2026-12-18', run = S.plan(from, 99, P, cmp), hits = run.filter((h) => h && !h.still), ch = { a: dayC, b: other, us: cmp };
    const where = (b, t) => (/Moon/.test(b) ? A.EclipticGeoMoon(t).lon : b === 'Sun' ? A.SunPosition(t).elon : A.Ecliptic(A.GeoVector(b, t, true)).elon), deg = { conjunct: 0, square: 90, trine: 120, opposite: 180 }, t = (i) => new Date(Date.UTC(2026, 11, 18, 5) + i * 864e5);
    const orb = (tb, who, np, as, x) => { let d = Math.abs(where(tb, x) - ch[who].pts[np]) % 360; if (d > 180) d = 360 - d; return Math.abs(d - deg[as]); }, id = (h) => h && [h.tb, h.aspect, h.who, h.np].join();
    const ex = hits.filter((h) => h.peakExact && !h.lunation), worst = Math.max(...ex.map((h) => orb(h.tb, h.who, h.np, h.aspect, new Date(h.peak)))); ok(ex.length > 60 && worst < 0.1, `${ex.length} exact times checked against the sky, worst ${worst.toFixed(3)}°`);
    ok(run.every((h, i) => !h || h.still || h.tb === 'Moon' || (h.lunation ? orb(h.tb, h.who, h.np, h.aspect, new Date(h.peak)) <= (h.eclipse ? 4 : 2) : h.exact || orb(h.tb, h.who, h.np, h.aspect, t(i + 0.5)) <= 1.02)), 'every other note is within its orb on its day');
    ok(hits.length >= 95 && hits.every((h) => h.why.length), `${hits.length} of 99 days touch a Time Lord, light, rising degree, ruler or strongest planet`);
    let tot = 0, kept = 0; for (const who in ch) for (const np of ['Sun', 'Moon', 'Ascendant']) for (const tb of ['Jupiter', 'Saturn']) for (const as in deg) { let was = -9; for (let i = 0; i < 99; i++) { const o = orb(tb, who, np, as, t(i + 0.5)); if (o < 0.04 && i - was > 5) { was = i; tot++; if (run.slice(Math.max(0, i - 4), i + 5).some((h) => id(h) === [tb, as, who, np].join())) kept++; } } }
    ok(tot > 2 && kept === tot, `every exact Jupiter or Saturn transit to a light or rising degree is told (${kept} of ${tot})`);
    ok(run.every((h, i) => !h || h.still || !h.why.includes('lord') || S.profection(ch[h.who], new Date(2026, 11, 18 + i, 12)).lord === h.np), 'a planet called the Time Lord is the one profection gives for that date');
    const soon = run.some((h, i) => h && !h.still && run.slice(i + 1, i + 6).some((x) => id(x) === id(h))), moon = hits.filter((h) => h.tb === 'Moon').length; ok(!soon && moon < 30, `no transit comes back within five days; the Moon speaks on ${moon}`);
    const script = `globalThis.Astronomy=require('astronomy-engine');import('./public/sky.js').then(()=>{const S=globalThis.OurSky,p=(la,lo,tz)=>({lat:la,lon:lo,tz}),a=S.chart({date:'1988-07-04',time:'14:20',place:p(41.9,-87.6,'America/Chicago')}),b=S.chart({date:'1990-01-10',time:'06:45',place:p(38.7,-9.1,'Europe/Lisbon')});console.log(JSON.stringify(S.plan('2026-12-18',99,[{who:'a',chart:a},{who:'b',chart:b}],S.composite(a,b))))})`;
    const zone = (TZ) => require('child_process').execFileSync(process.execPath, ['-e', script], { cwd: require('path').join(__dirname, '..'), env: { ...process.env, TZ } }).toString(), z = ['America/New_York', 'America/Los_Angeles', 'Europe/London', 'Australia/Sydney'].map(zone); ok(z[0].length > 5000 && z.every((x) => x === z[0]), 'phones in New York, Los Angeles, London and Sydney get the same 99 days');
    const ret = S.plan('2027-06-20', 30, [{ who: 'a', chart: S.chart({ date: '1990-07-04', time: '10:30', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } }) }], null).find((h) => h && h.ret && h.tb === 'Sun'); ok(ret && ret.newLord && Math.abs(new Date(ret.peak) - Date.UTC(2027, 6, 4, 12)) < 2 * 864e5, 'the solar return is named near the birthday, with the new Time Lord');
    const one = S.plan(from, 99, [{ who: 'a', chart: S.chart({ date: '1990-07-04', time: '', place: { lat: 44.48, lon: -73.21, tz: 'America/New_York' } }) }], null); ok(one.every((h) => !h || (h.np !== 'Ascendant' && h.np !== 'Moon' && !h.why.includes('lord') && !h.timed)), 'without a birth time: no rising degree, natal Moon, Time Lord or hour is claimed');
    ok(Array.from({ length: 99 }, (_, i) => new Date(2026, 11, 18 + i)).every((d) => S.moonSign(d).sign === S.day(d, []).moon.sign), 'with no charts, the note and the Sky page name the same Moon sign');
  }
  ok(S.synastry(dayC, other).every((x) => x.always && !/today|a good day/i.test(x.always)), 'birth contacts carry timeless lines, never "today"');
  const l = S.luminaries({ pts: { Sun: 15, Moon: 135 }, timeKnown: true }, { pts: { Sun: 255, Moon: 75 }, timeKnown: true });
  ok(l.find((x) => x.a === 'Sun' && x.b === 'Sun').kind === 'trine' && l.find((x) => x.a === 'Sun' && x.b === 'Moon').kind === 'sextile' && l.find((x) => x.a === 'Moon' && x.b === 'Moon').kind === 'sextile', 'Ptolemy IV.5 luminary test counts aspects by sign');
  // Lilly's points: Sun in Leo by day = domicile 5 + triplicity 3; Saturn in Aries by night = fall -4; Mars in Cancer = fall -4 + triplicity 3 (water)
  const sunLeo = S.fortitude('Sun', 135, 'day'), satAr = S.fortitude('Saturn', 15, 'night'), marsCn = S.fortitude('Mars', 105, 'night');
  ok(sunLeo.score === 8 && satAr.score === -4 && marsCn.score === -1, 'essential dignity points: Sun in Leo by day +8, Saturn in Aries -4, Mars in Cancer -1');
  const pc = { pts: { Sun: 10, Moon: 130, Mercury: 250, Venus: 20, Mars: 25, Jupiter: 300, Saturn: 200 }, timeKnown: true };
  const pa = S.analyze(pc).patterns.map((x) => x.kind).join(',');
  ok(/grand trine/.test(pa) && /stellium/.test(pa), 'patterns: a grand trine (Aries, Leo, Sagittarius) and an Aries stellium');
  console.log(f ? `${f} FAILED` : 'all passed'); process.exit(f ? 1 : 0);
})();
