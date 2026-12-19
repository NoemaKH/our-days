// Runs inside the page (see e2e-crib.js). This phone is Ada (a); Ben (b) moves through the API.
(async () => {
  const R = {}, $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const STOP = '/*STOP*/', stop = async (at) => { if (STOP === at) { await wait(1800); scrollTo(0, (document.querySelector('#cbCard') || document.body).getBoundingClientRect().top + scrollY - 70); throw 'stop'; } };
  const axe = async () => { if (!window.axe) return 'n/a'; const r = await window.axe.run(document.querySelector('#face-play')); return r.violations.map((v) => v.id + ':' + v.nodes.length + ' [' + v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ') + ']').join(','); };
  const until = async (f, ms = 6000) => { for (let t = 0; t < ms; t += 100) { try { if (f()) return true; } catch (e) {} await wait(100); } return false; };
  try {
    const n = new Date(), tk = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    $('#nA').value = 'Ada'; $('#nB').value = 'Ben'; $('#start').value = tk; $('#setupForm').requestSubmit();
    await until(() => !$('#invite').hidden);
    const code = $('#invLink').value.split('#join-')[1]; $('#invDone').click(); await until(() => !$('#app').hidden);
    const api = (body) => fetch('/api/couple', { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': code }, body: JSON.stringify(body) }).then((r) => r.json());
    const ben = () => fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': 'b' } }).then((r) => r.json());
    const ada = () => fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'game', 'x-who': 'a' } }).then((r) => r.json());
    const nudge = async () => { document.dispatchEvent(new Event('visibilitychange')); await wait(700); };
    R.barButtons = document.querySelectorAll('#facebar button').length;
    $('#facebar [data-go="play"]').click(); await until(() => $('#cbNew'));
    R.faceShown = !$('#face-play').hidden && $('#cubeName').textContent === 'Play';
    R.board = document.querySelectorAll('#cbBoard .board circle').length; R.pegsAtStart = document.querySelectorAll('#cbBoard .pegs circle').length;
    R.intro = $('#cbMain').textContent;
    $('#cbNew').click(); await until(() => document.querySelectorAll('#cbHand .cbc').length === 6);
    R.hand6 = document.querySelectorAll('#cbHand .cbc').length; R.opp6 = document.querySelectorAll('.cbopp .cbimg').length; R.status1 = $('#cbStatus').textContent;
    R.cut = $('.cbcut') ? $('.cbcut').textContent : '';
    R.cardArt = document.querySelectorAll('#cbHand .cbc svg text').length >= 6;
    R.pres0 = $('#cbPres').textContent; await stop('deal');
    // Ben discards first, by the API
    let b = await ben(); R.benSeesOwn = Array.isArray(b.game.hands.b) && typeof b.game.hands.a === 'number';
    await api({ action: 'game', who: 'b', v: b.v, move: { type: 'discard', cards: b.game.hands.b.slice(0, 2) } });
    // Ada chooses two on the screen
    const btns = () => [...document.querySelectorAll('#cbHand .cbc')];
    btns()[0].click(); await wait(50); R.btnOne = $('#cbGo').disabled; btns()[1].click(); await wait(50); btns()[2].click(); await wait(50);
    R.selTwo = document.querySelectorAll('#cbHand .cbc.sel').length; R.btnTwo = !$('#cbGo').disabled && /Send these two/.test($('#cbGo').textContent);
    $('#cbGo').click(); await until(() => /turn|lead/i.test(($('#cbStatus') || {}).textContent || ''));
    const G0 = (await ada()).game; R.cutCard = { w: Math.round($('.cbdeck .starter').getBoundingClientRect().width), crib: Math.round(($('.cbcrib .cbimg') || $('.cbempty')).getBoundingClientRect().width), name: $('.cbcutn').textContent };
    R.axePeg = await axe();
    R.afterDiscard = $('#cbStatus').textContent; R.starterShown = !!$('.cbdeck .starter'); R.hand4 = btns().length; R.pres1 = $('#cbPres').textContent;
    // play the first hand out: Ada taps, Ben plays through the API
    let guard = 0;
    while (guard++ < 40) {
      const g = (await ada()).game; if (g.phase !== 'peg') break;
      if (g.peg.turn === 'a') {
        await until(() => /Your (turn|lead)/.test($('#cbStatus').textContent), 4000);
        if (R.fold == null) { scrollTo(0, 0); await wait(400); const hb = $('#cbHand').getBoundingClientRect().bottom + scrollY, bar = $('#facebar').getBoundingClientRect().height; R.fold = { hand: Math.round(hb), view: innerHeight, bar: Math.round(bar), go: Math.round($('#cbGo').getBoundingClientRect().bottom + scrollY), parts: ['header', '#cbCard', '.cbtop', '#cbScore', '#cbBoard', '#cbPres', '.cbsince', '#cbStatus', '#cbSide', '.cbtable', '#cbHand'].map((q) => { const e = $(q); if (!e) return q + ':-'; const r = e.getBoundingClientRect(); return q + ':' + Math.round(r.top + scrollY) + '-' + Math.round(r.bottom + scrollY); }).join(' ') }; }
        const can = btns().filter((x) => !x.classList.contains('dim'));
        if (!R.dimChecked && btns().some((x) => x.classList.contains('dim'))) { R.dimChecked = true; btns().find((x) => x.classList.contains('dim')).click(); await wait(50); R.dimToast = $('#toast').textContent; }
        const before = (await ada()).v; can[0].click(); await wait(50); if (!R.selOne) R.selOne = $('#cbGo').textContent;
        btns().find((x) => x.classList.contains('sel')).click(); await until(() => document.querySelectorAll('#cbHand .cbc').length < can.length + (btns().length - can.length) || /Ben's turn|show/i.test($('#cbStatus').textContent), 3000);
        const after = (await ada()).v; R.adaPlays = (R.adaPlays || 0) + (after > before ? 1 : 0);
      } else {
        const bb = await ben(); const c = bb.game.hands.b.find((x) => bb.game.peg.count + Math.min(10, 'A23456789TJQK'.indexOf(x[0]) + 1) <= 31);
        await api({ action: 'game', who: 'b', v: bb.v, move: { type: 'play', card: c } }); await nudge();
        if (R.pileSeen && !R.stop2) { R.stop2 = 1; await stop('peg'); }
        if (R.since == null && $('.cbsince')) R.since = $('.cbsince').textContent;
        if (!R.pileSeen) { R.pileSeen = document.querySelectorAll('.cbpiles .cbpile').length; R.countShown = $('.cbcount b').textContent; }
      }
    }
    await nudge(); await until(() => $('.cbshow'));
    await stop('show');
    R.axeShow = await axe();
    R.show = document.querySelectorAll('.cbpart').length; R.recite = [...document.querySelectorAll('.cbrec')].map((x) => x.textContent.trim()).join(' | ');
    R.logLines = document.querySelectorAll('#cbLog li').length; R.logText = $('#cbLog') ? $('#cbLog').textContent : '';
    R.pegsDrawn = document.querySelectorAll('#cbBoard .pegs circle').length;
    const gs = (await ada()).game; R.scores = gs.pegs.a[0] + '-' + gs.pegs.b[0];
    R.scoreLine = $('#cbScore').textContent;
    { const it = document.querySelector('.cbitem[data-cards]'); if (it) { it.querySelector('button').click(); await wait(50); R.lit = document.querySelectorAll('.cbrow .cbimg.lit').length; } else R.lit = -1; }
    R.tallyRows = document.querySelectorAll('#cbTally tbody tr').length;
    R.showStatus = $('#cbStatus').textContent; R.nextBtn = $('#cbNext').textContent; R.nextDealer = gs.dealer === 'a' ? 'b' : 'a';
    $('#cbNext').click(); await until(() => document.querySelectorAll('#cbHand .cbc').length === 6);
    R.hand2 = (await ada()).game.hand; R.dealerSwapped = (await ada()).game.dealer !== gs.dealer;
    // away from the face: when it becomes Ada's move, the Play button wears a dot
    $('#facebar [data-go="day"]').click(); await wait(800);
    b = await ben(); await api({ action: 'game', who: 'b', v: b.v, move: { type: 'discard', cards: b.game.hands.b.slice(0, 2) } }); await nudge();
    R.dotWhileAway = !$('#facebar [data-go="play"] .dot').hidden;
    const both = async (until3) => { let G = await ada();
      for (let i = 0; i < 2000 && G.game.phase !== 'done' && !until3(G.game); i++) {
        const g = G.game;
        if (g.phase === 'discard') { for (const w of ['a', 'b']) { const me = w === 'a' ? await ada() : await ben(); if (Array.isArray(me.game.disc[w]) ? !me.game.disc[w].length : !me.game.disc[w]) { if (me.game.phase === 'discard') await api({ action: 'game', who: w, v: me.v, move: { type: 'discard', cards: me.game.hands[w].slice(0, 2) } }); } } }
        else if (g.phase === 'peg') { const w = g.peg.turn, me = w === 'a' ? await ada() : await ben(); const c = me.game.hands[w].find((x) => me.game.peg.count + Math.min(10, 'A23456789TJQK'.indexOf(x[0]) + 1) <= 31); await api({ action: 'game', who: w, v: me.v, move: { type: 'play', card: c } }); }
        else if (g.phase === 'show') await api({ action: 'game', who: 'b', v: G.v, move: { type: 'next', hand: g.hand } });
        G = await ada();
      } return G; };
    await both((g) => g.hand === 3 || g.phase === 'done');
    if ((await ada()).game.phase !== 'done') {
      $('#facebar [data-go="play"]').click(); await until(() => $('.cbaway'), 5000);
      R.away = ($('.cbaway summary') || {}).textContent || ''; R.awayParts = document.querySelectorAll('.cbaway .cbpart').length;
      $('.cbaway').open = true; $('#cbAwayOk').click(); await wait(200); R.awayGone = !$('.cbaway');
      $('#facebar [data-go="day"]').click(); await wait(600);
    } else R.away = 'skipped: game over';
    // finish the game quickly through the API for both players
    let G = await ada();
    for (let i = 0; i < 2000 && G.game.phase !== 'done'; i++) {
      const g = G.game;
      if (g.phase === 'discard') { for (const w of ['a', 'b']) { const me = w === 'a' ? await ada() : await ben(); if (Array.isArray(me.game.disc[w]) ? !me.game.disc[w].length : !me.game.disc[w]) { if (me.game.phase === 'discard') await api({ action: 'game', who: w, v: me.v, move: { type: 'discard', cards: me.game.hands[w].slice(0, 2) } }); } } }
      else if (g.phase === 'peg') { const w = g.peg.turn, me = w === 'a' ? await ada() : await ben(); const c = me.game.hands[w].find((x) => me.game.peg.count + Math.min(10, 'A23456789TJQK'.indexOf(x[0]) + 1) <= 31); await api({ action: 'game', who: w, v: me.v, move: { type: 'play', card: c } }); }
      else if (g.phase === 'show') await api({ action: 'game', who: 'b', v: G.v, move: { type: 'next', hand: g.hand } });
      G = await ada();
    }
    $('#facebar [data-go="play"]').click(); await until(() => $('#cbAgain'), 5000);
    R.done = G.game.phase === 'done' && !!$('#cbAgain'); R.doneStatus = $('#cbStatus').textContent; R.winLine = ($('.cbwin') || {}).textContent; R.final = G.game.pegs.a[0] + '-' + G.game.pegs.b[0];
    await stop('done');
    if ($('#cbGG')) { $('#cbGG').click(); await wait(500); R.gg = /Good game/.test($('#toast').textContent) && (await fetch('/api/couple', { headers: { 'x-couple': code } }).then((r) => r.json())).touches.a > 0; }
    R.wins = [...document.querySelectorAll('.cbwins b')].map((x) => x.textContent).join('-'); R.games = document.querySelectorAll('.cbgames li').length;
    R.winnerPeg = (() => { const w = G.game.winner; return G.game.pegs[w][0] === 121; })();
    $('#cbAgain').click(); await until(() => document.querySelectorAll('#cbHand .cbc').length === 6);
    const g2 = (await ada()).game; R.game2 = g2.n === 2 && g2.record.length === 1 && g2.dealer !== G.game.winner;
    // Ben sets game 2 aside: Ada's table says so, and the scorecard notes it
    { const bb = await ben(); await api({ action: 'game', who: 'b', v: bb.v, move: { type: 'new', over: true } });
      await until(() => /set game 2 aside/.test(($('.cbaway') || {}).textContent || ''), 6000);
      R.aside = ($('.cbaway') || {}).textContent || ''; R.asideCard = [...document.querySelectorAll('.cbgames li')].map((x) => x.textContent).join(' | '); }
    $('#cubeBtn').click(); await wait(100); R.ovCards = document.querySelectorAll('#overview .ovcard').length; R.ovPlay = ($('#overview .ovcard[data-go="play"] .ovsum') || {}).textContent; $('#ovClose').click();
    R.small = [...document.querySelectorAll('#face-play button,#facebar button')].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 44 ).map((e) => e.className || e.textContent).slice(0, 5);
    // every way a go can happen, set out on the table in turn (the poll is answered with staged hands, so nothing is left to the deal)
    {
      $('#facebar [data-go="play"]').click(); await wait(400);
      const real = window.fetch, pl = (who, card, count, round = 0) => ({ who, card, count, pts: 0, round }), ev = (p) => ({ who: p.who, kind: 'play', card: p.card, count: p.count });
      let v = (await ada()).v, cur = null;
      window.fetch = (u, o) => (o && o.headers && o.headers['x-part'] === 'game' && o.headers['x-who'] === 'a' ? Promise.resolve(new Response(JSON.stringify({ game: cur, v, seen: { a: 0, b: 0 }, now: Date.now() }), { status: 200 })) : real(u, o));
      const base = [pl('a', 'TS', 10), pl('b', '8D', 18), pl('a', 'TH', 28)];
      const stage = async (name, { count, said = null, turn, a = ['9S', 'JH'], b = 2, played = base, extra = [], goes = 0 }) => {
        cur = { ...JSON.parse(JSON.stringify(G0)), n: 90, hand: 1, phase: 'peg', prev: null, last: null, starter: '5H', hands: { a, b }, peg: { count, said, turn, last: played[played.length - 1].who, seq: [], played, goes }, events: [...played.map(ev), ...extra] };
        v += 1; for (const m of document.querySelectorAll('.cbmoment')) m.remove();
        const was = $('#cbStatus') && $('#cbStatus').innerHTML; await until(() => $('#cbStatus') && $('#cbStatus').innerHTML !== was, 8000); await wait(60);
        const o = { text: $('#cbStatus').textContent, tag: ($('.cbgob') || {}).textContent || '', flash: ($('.cbmoment') || {}).textContent || '' };
        scrollTo(0, 0); await wait(50); o.hand = Math.round($('#cbHand').getBoundingClientRect().bottom + scrollY);
        if (name === 'theirs') { const s = $('#cbSide'); R.cutFits = s.scrollWidth <= s.clientWidth + 1; R.axeGo = await axe(); }
        (R.go ||= {})[name] = o; await stop('go-' + name);
      };
      await stage('plain', { count: 18, turn: 'a', a: ['2S', '9S', 'JH'], played: base.slice(0, 2) });
      await stage('theirs', { count: 28, said: 'b', turn: 'a', a: ['2S', 'JH'], extra: [{ who: 'b', kind: 'go', count: 28 }] });
      await stage('plain2', { count: 18, turn: 'a', a: ['2S', '9S'], played: base.slice(0, 2) });
      await stage('mine', { count: 28, said: 'a', turn: 'b', extra: [{ who: 'a', kind: 'go', count: 28 }] });
      await stage('point', { count: 0, turn: 'a', goes: 1, extra: [{ who: 'a', kind: 'go', count: 28 }, { who: 'b', kind: 'go', pts: 1, why: 'one for the go' }] });
      await stage('thirtyone', { count: 0, turn: 'b', goes: 1, b: 1, played: [...base, pl('a', '3C', 31)], extra: [{ who: 'a', kind: 'peg', pts: 2, why: 'thirty-one', card: '3C' }] });
      await stage('out', { count: 18, said: 'b', turn: 'a', b: 0, a: ['2S', '9S'] });
      window.fetch = real;
    }
    R.pageWide = document.documentElement.scrollWidth > innerWidth + 1;
  } catch (e) { if (e === 'stop') return; R.error = String((e && e.stack) || e); }
  const p = document.createElement('pre'); p.id = '__r'; p.hidden = true; p.textContent = JSON.stringify(R);
  (window.parent !== window ? parent.document.body : document.body).append(p); // in a phone-sized frame, report to the page around it
})();
