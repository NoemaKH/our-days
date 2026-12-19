// Runs inside the page (see e2e-sketch.js). This phone is Ada (a); Ben (b) draws and posts through the API.
(async () => {
  const R = {}, $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const STOP = '/*STOP*/', stop = async (at) => { if (STOP === at) { await wait(1500); scrollTo(0, 0); throw 'stop'; } };
  const axe = async (sel) => { if (!window.axe) return 'n/a'; const r = await window.axe.run(document.querySelector(sel)); return r.violations.map((v) => v.id + ':' + v.nodes.length + ' [' + v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ') + ']').join(','); };
  // a small fetch on each turn lets real time pass: headless virtual time otherwise races ahead of storage and image work
  const until = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 100) { try { if (f()) return true; } catch (e) {} await wait(100); await fetch('/favicon-32.png').catch(() => {}); } return false; };
  const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date(), tk = key(now), yk = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  window.confirm = () => true;
  try {
    $('#nA').value = 'Ada'; $('#nB').value = 'Ben'; $('#start').value = yk; $('#setupForm').requestSubmit();
    await until(() => !$('#invite').hidden);
    const code = $('#invLink').value.split('#join-')[1]; $('#invDone').click(); await until(() => !$('#app').hidden);
    const api = (body) => fetch('/api/couple', { method: 'POST', headers: { 'content-type': 'application/json', 'x-couple': code }, body: JSON.stringify(body) }).then((r) => r.json());
    const dget = (page) => fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'doodle', ...(page ? { 'x-page': String(page) } : {}) } }).then((r) => r.json());
    const nudge = async () => { document.dispatchEvent(new Event('visibilitychange')); await wait(900); };
    const pic = (w, h, hue) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, `hsl(${hue},60%,60%)`); g.addColorStop(1, `hsl(${hue + 60},50%,30%)`); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { x.fillStyle = `hsla(${Math.random() * 360},70%,50%,.5)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 30, 0, 7); x.fill(); } return c; };
    const benPet = (day, cap) => { const c = pic(600, 750, 200); const src = c.toDataURL('image/jpeg', 0.7); return api({ action: 'pet', who: 'b', day, img: src, thumb: src, w: 600, h: 750, caption: cap }); };
    R.barButtons = document.querySelectorAll('#facebar button').length; R.labelW = [...document.querySelectorAll('#facebar button')].map((b) => b.textContent + ':' + b.querySelector('span').getBoundingClientRect().width.toFixed(1) + '/' + b.getBoundingClientRect().width.toFixed(1)).join(' ');
    R.clipped = [...document.querySelectorAll('#facebar button')].filter((b) => { const s = b.querySelector('span'), r = s.getBoundingClientRect(), q = b.getBoundingClientRect(); return r.width > q.width || r.left < q.left - 0.5 || r.right > q.right + 0.5; }).map((b) => b.textContent);
    { const all = JSON.parse(localStorage.getItem('ourdays.sketch') || '{}'); all[code] = { ...(all[code] || {}), pend: [{ id: 'offline01', who: 'a', color: '#2A6B4F', w: 6, pts: '850,60 900,110 950,60', dur: 300, page: 1, at: Date.now() }] }; localStorage.setItem('ourdays.sketch', JSON.stringify(all)); }
        $('#facebar [data-go="sketch"]').click(); await until(() => /lines? by you/.test($('#sbCanvas').getAttribute('aria-label')) && !/Opening/.test($('#sbWho').textContent));
    await until(() => /: 1 line by you/.test($('#sbCanvas').getAttribute('aria-label')), 4000);
    R.offlineShown = /: 1 line by you/.test($('#sbCanvas').getAttribute('aria-label'));
    await wait(1600); R.offlineSent = (await dget()).strokes.some((x) => x.id === 'offline01');
    R.faceShown = !$('#face-sketch').hidden && $('#cubeName').textContent === 'Sketchbook';
    R.tabs = [...document.querySelectorAll('.sbtabs [role=tab]')].map((b) => b.textContent).join('|');
    const pr = $('#sbPaper').getBoundingClientRect(); R.paperRatio = pr.height / pr.width;
    R.inks = document.querySelectorAll('#sbInks [role=radio]').length; R.nibs = document.querySelectorAll('#sbNibs [role=radio]').length;
    { // every ink shows without scrolling, in hue order; a finger slid along the ribbon picks, and the cube stays put
      const box = $('#sbInks'), all = () => [...box.querySelectorAll('[role=radio]')], chosen = () => box.querySelector('[aria-checked=true]').dataset.ink;
      const first = chosen(), bb = box.getBoundingClientRect(), y = bb.top + 22;
      const hue = (h) => { const [r, g, b] = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4); };
      const hues = all().slice(0, 10).map((b) => hue(b.dataset.ink));
      const at = (k) => { const r = all()[k].getBoundingClientRect(); return r.left + r.width / 2; };
      const slide = async (from, to) => {
        const t = (type, x) => { const el = all()[from], o = new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [o], changedTouches: [o] })); };
        const p = (type, x) => box.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: x, clientY: y }));
        t('touchstart', at(from)); p('pointerdown', at(from)); const a = chosen(); p('pointermove', at(to)); const b = chosen(), name = box.dataset.name; p('pointerup', at(to)); t('touchend', at(to)); await wait(300);
        return a === all()[from].dataset.ink && b === all()[to].dataset.ink && name === all()[to].getAttribute('aria-label') && !box.classList.contains('sliding') && !$('#face-sketch').hidden && $('#facebar [data-go=sketch]').getAttribute('aria-current') !== null;
      };
      R.ribbon = { fits: box.scrollWidth <= box.clientWidth + 1 && all().every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), order: hues.every((h, k) => !k || h > hues[k - 1]), width: +(bb.width / 14).toFixed(1), right: await slide(0, 13), left: await slide(13, 0) };
      box.querySelector('[data-ink="' + first + '"]').click(); await wait(50); R.ribbon.tap = chosen() === first;
    }
    if ('/*FRAMEH*/') { scrollTo(0, 0); await wait(100); R.fold = { paper: Math.round($('#sbPaper').getBoundingClientRect().bottom), tools: Math.round($('.sbrow').getBoundingClientRect().bottom), view: innerHeight, bar: Math.round($('#facebar').getBoundingClientRect().height) }; }
    // Ada draws a line with her finger, top left
    const live = $('#sbLive'), lr = () => live.getBoundingClientRect();
    const drawLine = async (pts) => {
      const r = lr(), ev = (t, p) => live.dispatchEvent(new PointerEvent(t, { pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: r.left + p[0] / 1000 * r.width, clientY: r.top + p[1] / 1333 * r.height }));
      ev('pointerdown', pts[0]); for (const p of pts.slice(1)) { ev('pointermove', p); await wait(16); } ev('pointerup', pts[pts.length - 1]);
    };
    await drawLine([[100, 120], [160, 170], [220, 230], [280, 260], [340, 300], [400, 330]]);
    await wait(1800);
    let d = await dget(); R.myStroke = d.strokes.find((s) => s.who === 'a' && s.id !== 'offline01');
    R.axeDoodle = await axe('#face-sketch');
    // Ben draws bottom right through the API; Ada's page should pick it up on its own
    await api({ action: 'stroke', who: 'b', page: 1, id: 'benline1', color: '#C0566B', w: 16, pts: '600,900 700,1000 800,1100 900,1200', dur: 600 });
    const inked = () => { const c = $('#sbCanvas'), x = c.getContext('2d'), w = c.width, h = c.height; const im = x.getImageData(Math.round(w * 0.55), Math.round(h * 0.65), Math.round(w * 0.4), Math.round(h * 0.3)).data; let n = 0; for (let i = 3; i < im.length; i += 4) if (im[i] > 0) n++; return n; };
    await until(() => inked() > 20, 6000); R.benInk = inked(); R.who = $('#sbWho').textContent; R.blankLine = '';
    // the prompt, a heart for the page, and Ben's sticker arriving
    R.prompt = $('#sbPrompt').textContent;
    $('#sbLove').click(); await wait(600);
    R.loveMine = (await (await fetch('/api/couple', { headers: { 'x-couple': code } })).json()).reacts.some((x) => x.target === 'page:1' && x.who === 'a' && x.kind === 'heart') && $('#sbLove').getAttribute('aria-pressed') === 'true';
    await api({ action: 'react', who: 'b', target: 'page:1', kind: 'spark' }); document.dispatchEvent(new Event('visibilitychange'));
    await until(() => /Ben lit up at doodle page 1/.test($('#toast').textContent), 4000); R.loveToast = $('#toast').textContent; R.stickers = document.querySelectorAll('#sbStick .sbst').length;
    await stop('doodle');
    // a second line, then undo: only Ada's own last line goes
    await drawLine([[150, 600], [300, 650], [450, 700]]); await wait(1500);
    $('#sbUndo').click(); await wait(1200);
    d = await dget(); R.undoServer = d.strokes.filter((s) => s.who === 'a').length;
    R.undoLeft = +(/: (\d+) lines? by you/.exec($('#sbCanvas').getAttribute('aria-label')) || [])[1];
    // undo at once, while the line is still on its way, then draw another: the undone one stays gone, the next one arrives
    await drawLine([[600, 300], [700, 320], [800, 340]]); $('#sbUndo').click();
    await drawLine([[600, 400], [700, 420], [800, 440]]); await wait(3500);
    d = await dget(); R.quickUndo = { gone: !d.strokes.some((x) => /^.{0,}$/.test(x.id) && x.pts.startsWith('600,300')), next: d.strokes.some((x) => x.pts.startsWith('600,400')), shown: +(/: (\d+) lines? by you/.exec($('#sbCanvas').getAttribute('aria-label')) || [])[1], server: d.strokes.filter((x) => x.who === 'a').length };
    // turn the page
    $('#sbTurn').click(); await until(() => /Page 2/.test($('#sbPageNo').textContent), 5000);
    d = await dget(); R.turned = d.page; R.pageNo = $('#sbPageNo').textContent; R.blank = /: 0 lines by you, 0 by Ben/.test($('#sbCanvas').getAttribute('aria-label'));
    // Ben draws on page 2 and turns it; Ada's page follows
    await api({ action: 'stroke', who: 'b', page: 2, id: 'benline2', color: '#2F7F9A', w: 6, pts: '100,100 900,1200', dur: 400 });
    await api({ action: 'turn', who: 'b', page: 2 });
    await until(() => /Page 3/.test($('#sbPageNo').textContent), 6000); R.benTurnSeen = /Page 3/.test($('#sbPageNo').textContent) ? 3 : $('#sbPageNo').textContent;
    // away on the Day face, Ben draws: the Sketch button wears a dot
    $('#facebar [data-go="day"]').click(); await wait(900);
    await api({ action: 'stroke', who: 'b', page: 3, id: 'benline3', color: '#7A5BA6', w: 16, pts: '500,500 520,560', dur: 300 });
    await nudge(); R.dotDoodle = !$('#facebar [data-go="sketch"] .dot').hidden;
    // the pet love book: Ada picks a photo
    $('#facebar [data-go="sketch"]').click(); await wait(900);
    $('#sbTabP').click(); await until(() => $('#sbAdd'));
    const blob = await new Promise((r) => pic(2400, 3000, 30).toBlob(r, 'image/jpeg', 0.95));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'pip.jpg', { type: 'image/jpeg' }));
    $('#sbFile').files = dt.files; $('#sbFile').dispatchEvent(new Event('change'));
    await until(() => { const im = $('#sbToday .pol:not(.empty) img'); return im && /^data:image/.test(im.src); }, 10000);
    R.myPetImg = !!$('#sbToday .pol:not(.empty) img'); R.toastUp = $('#toast').textContent; R.capRow = !$('#sbCapRow').hidden;
    let st = await (await fetch('/api/couple', { headers: { 'x-couple': code } })).json(); R.myPet = st.pets.some((p) => p.who === 'a' && p.day === tk);
    const sz = async (full) => ((await (await fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'pets', 'x-days': tk, ...(full ? { 'x-size': 'full' } : {}) } })).json()).pets.find((p) => p.who === 'a') || {}).src.length;
    R.myPetSize = { img: await sz(true), thumb: await sz(false) };
    $('#sbCap').value = 'Pip, sun-drunk'; $('#sbCap').dispatchEvent(new Event('change')); await wait(800);
    st = await (await fetch('/api/couple', { headers: { 'x-couple': code } })).json(); R.caption = (st.pets.find((p) => p.who === 'a') || {}).caption;
    // Ben's slot is empty: send him a paw
    R.pawBtn = !!$('#sbPaw'); $('#sbPaw').click(); await until(() => $('.sbpawsent'), 3000);
    R.pawSent = !!$('.sbpawsent') && (await (await fetch('/api/couple', { headers: { 'x-couple': code } })).json()).touchKinds.a === 'paw';
    R.axePets = await axe('#face-sketch');
    // Ben's photos: one for yesterday (the book so far), and today's while Ada is away
    await benPet(yk, 'Moss on the rug'); await api({ action: 'pet', who: 'a', day: yk, img: (await (await fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'pets', 'x-days': yk } })).json()).pets[0].src, thumb: (await (await fetch('/api/couple', { headers: { 'x-couple': code, 'x-part': 'pets', 'x-days': yk } })).json()).pets[0].src, w: 600, h: 750, caption: 'Pip and the box' });
    $('#facebar [data-go="day"]').click(); await wait(900);
    await benPet(tk, 'Moss, mid-yawn'); document.dispatchEvent(new Event('visibilitychange'));
    await until(() => /pet photo/.test($('#toast').textContent), 3000); R.toastPet = $('#toast').textContent;
    R.dotPet = !$('#facebar [data-go="sketch"] .dot').hidden;
    $('#facebar [data-go="sketch"]').click(); await until(() => document.querySelectorAll('#sbToday .pol:not(.empty) img[src^="data:"]').length === 2, 6000);
    R.theirPetImg = document.querySelectorAll('#sbToday .pol:not(.empty) img[src^="data:"]').length === 2; R.both = !!$('.sbboth');
    await until(() => document.querySelector('#sbBook .sbpage img[src^="data:"]'), 4000);
    R.bookPage = ($('#sbBook .sbday') || {}).textContent;
    R.streak = $('.sbstreak p').textContent;
    // reactions on photos, both ways, and a paw from Ben
    $('#sbToday [data-react^="pet:"][data-kind="heart"]').click(); await wait(600);
    R.reactMine = (await (await fetch('/api/couple', { headers: { 'x-couple': code } })).json()).reacts.some((x) => x.target === `pet:${tk}:b` && x.who === 'a' && x.kind === 'heart') && !!$('#sbToday .pol[data-k^="' + tk + '|b"] .sbon');
    await api({ action: 'react', who: 'b', target: `pet:${tk}:a`, kind: 'paw' }); document.dispatchEvent(new Event('visibilitychange'));
    await until(() => /Ben sent a paw for today's pet photo/.test($('#toast').textContent), 4000); R.reactToast = $('#toast').textContent;
    R.badgeOnMine = !!$('#sbToday .pol[data-k^="' + tk + '|a"] .sbon');
    await api({ action: 'touch', who: 'b', kind: 'paw' }); await wait(300); document.dispatchEvent(new Event('visibilitychange'));
    await until(() => /Ben sent you a paw/.test($('#toast').textContent), 4000); R.pawToast = $('#toast').textContent;
    $('#sbSound').click(); R.soundSync = $('#sbSound').getAttribute('aria-pressed') === 'false' && $('#cbSound').textContent === 'Sound off'; $('#sbSound').click();
    await stop('pets');
    $('#sbToday button.ph[data-who="b"]').click(); const shown = await until(() => !$('#sbLight').hidden && /^data:/.test($('#sbLightImg').src), 4000);
    $('#sbLight').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100); R.lightbox = shown && $('#sbLight').hidden;
    R.small = [...document.querySelectorAll('#face-sketch button,#facebar button')].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 44).map((e) => e.className || e.textContent).slice(0, 5);
    $('#sbTabD').click(); await wait(600);
    R.small = R.small.concat([...document.querySelectorAll('#face-sketch button')].filter((e) => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 44).map((e) => e.className || e.getAttribute('aria-label') || e.textContent).slice(0, 5));
    // the keepsake
    $('#keepOpen').click(); R.printWait = $('#keepPrint').disabled && /Gathering/.test($('#keepPrint').textContent); await until(() => document.querySelector('.kdoods figure') && document.querySelector('.kpets img[src^="data:"]'), 6000);
    await until(() => !$('#keepPrint').disabled, 6000); R.printReady = !$('#keepPrint').disabled;
    R.keepDoods = document.querySelectorAll('.kdoods figure').length; R.keepPets = document.querySelectorAll('.kpets img[src^="data:"]').length;
    $('#keepBack').click(); await wait(200);
    $('#cubeBtn').click(); await wait(500); R.ovCards = document.querySelectorAll('.ovcard').length; R.ovSketch = $('[data-sum="sketch"]').textContent; $('#ovClose').click();
    R.pageWide = document.documentElement.scrollWidth > innerWidth + 1;
  } catch (e) { if (e === 'stop') return; R.error = String((e && e.stack) || e); }
  const p = document.createElement('pre'); p.id = '__r'; p.hidden = true; p.textContent = JSON.stringify(R);
  (window.parent !== window ? parent.document.body : document.body).append(p);
})();
