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
  ok(b.transits.length <= 4 && b.transits[0].kind === 'moon', 'at most four transits, the Moon first');
  ok(!/\ba (air|earth|annular)\b/.test(JSON.stringify(S.day(new Date(2027, 1, 6), []))), 'articles read right (an air, an earth)');
  console.log(f ? `${f} FAILED` : 'all passed'); process.exit(f ? 1 : 0);
})();
