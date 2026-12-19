// End-to-end check in headless Chrome against the local server: setup, partner line,
// wrong-direction refusal, completing the X, reflections, and content cards.
// Run: node scripts/e2e.js   (needs Google Chrome; macOS path by default, or $CHROME)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import cp from 'node:child_process';
import { server } from './dev-server.js';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const steps = `(async()=>{const R={};const $=s=>document.querySelector(s);const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
const n=new Date(),tk=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');
R.setupBar=getComputedStyle($('#facebar')).display==='none'&&$('#cubeBtn').hidden;R.setupShown=!$('#setup').hidden;
$('#nA').value='Ada';$('#nB').value='Ben';$('#start').value=tk;$('#anni').value=tk;const b5=new Date(n.getFullYear(),n.getMonth(),n.getDate()+5);$('#bdB').value=b5.getFullYear()+'-'+String(b5.getMonth()+1).padStart(2,'0')+'-'+String(b5.getDate()).padStart(2,'0');
$('#setupForm').requestSubmit();for(let i=0;i<40&&$('#invite').hidden;i++)await wait(100);
R.invite=$('#invLink').value.replace(location.origin,'');const code=R.invite.replace('/#join-','');
await fetch('/api/couple',{method:'POST',headers:{'content-type':'application/json','x-couple':code},body:JSON.stringify({action:'mark',day:tk,who:'b',dir:'a',path:'10,10 50,50 90,90',note:'from ben'})});
$('#invDone').click();for(let i=0;i<40&&$('#app').hidden;i++)await wait(100);await wait(150);R.replay=!!$('#theirLine')&&/stroke-dashoffset/.test($('#theirLine').style.transition);R.replayBtn=!$('#replay').hidden;R.printBefore=$('#printt').textContent;
R.banner=$('#banner').hidden?'':$('#banner').textContent;R.dayline=$('#dayline').textContent;R.veiled=$('#quote').textContent;
R.seal=!$('#seal').hidden;${process.env.STOPAT==='veiled'?"throw 'stop';":''}$('#open').click();await wait(50);R.reveal=$('#quote').classList.contains('reveal');R.sealGone=$('#seal').hidden;R.quote=$('#quote').textContent;R.cite=$('#cite').textContent;R.theme=$('#theme').textContent;R.basis=$('#basis').textContent.slice(0,60);R.media=$('#mtitle').textContent+' | '+$('#mlink').href;
R.sky=!$('#skyCard').hidden;R.skyWhen=$('#skyWhen').textContent;R.moonName=$('#moonName').textContent;R.moonSub=$('#moonSub').textContent;R.transit1=($('#transits .tr b')||{}).textContent;R.moonPath=$('#moon').innerHTML.length;R.mq=document.querySelectorAll('.day .mq').length;R.lockedNote=$('#theirs').textContent;R.hint0=$('#hint').textContent;
const pad=$('#pad');const stroke=(x0,y0,x1,y1)=>{const r=pad.getBoundingClientRect();const P=t=>({clientX:r.left+r.width*(x0+(x1-x0)*t)/100,clientY:r.top+r.height*(y0+(y1-y0)*t)/100,pointerId:1,bubbles:true});pad.dispatchEvent(new PointerEvent('pointerdown',P(0)));for(let i=1;i<=12;i++)pad.dispatchEvent(new PointerEvent('pointermove',P(i/12)));pad.dispatchEvent(new PointerEvent('pointerup',P(1)));};
stroke(10,10,90,90);await wait(400);R.wrongDir=$('#hint').textContent;
stroke(90,10,10,90);await wait(400);R.toast=$('#toast').textContent;R.both=!!document.querySelector('.day.today.both');R.hint1=$('#hint').textContent;R.theirNote=$('#theirs').textContent;
$('#note').value='from ada';$('#note').dispatchEvent(new Event('blur'));await wait(600);
const st=await (await fetch('/api/couple',{headers:{'x-couple':code}})).json();R.server=st.marks.map(m=>m.who+':'+m.dir+':'+m.note).sort().join(' / ');
R.progress=$('#progt').textContent;R.stats=[$('#sTog').textContent,$('#sStreak').textContent,$('#sLeft').textContent].join(',');
R.nextBefore=$('#next').textContent;
R.inkDef=!!document.getElementById('ink');R.gridFilter=getComputedStyle(document.querySelector('.day polyline')).filter;R.padFilter=getComputedStyle(document.querySelector('#pad polyline.m')).filter;
{const post0=(b)=>fetch('/api/couple',{method:'POST',headers:{'content-type':'application/json','x-couple':code},body:JSON.stringify(b)});
const pb=setInterval(()=>post0({action:'hold',who:'b',on:true}),700);await post0({action:'hold',who:'b',on:true});
const br=$('#breath'),r0=br.getBoundingClientRect(),ev=(t)=>br.dispatchEvent(new PointerEvent(t,{pointerId:7,bubbles:true,clientX:r0.left+50,clientY:r0.top+50}));
ev('pointerdown');await wait(2600);${process.env.STOPAT==='breath'?"throw 'stop';":''}R.breathStatus=$('#breathStatus').textContent;R.breathScale=$('#breathRing').style.transform;R.breathHeld=br.classList.contains('held');R.btop=Math.round(br.getBoundingClientRect().top+scrollY);
ev('pointerup');await wait(300);R.breathAfter=$('#breathStatus').textContent+'|'+$('#breathText').textContent;clearInterval(pb);await post0({action:'hold',who:'b',on:false});
$('#thanksIn').value='your patience';$('#thanksIn').dispatchEvent(new Event('input'));$('#thanksIn').dispatchEvent(new Event('blur'));await wait(500);
await post0({action:'thanks',day:tk,who:'b',text:'how you listened'});document.dispatchEvent(new Event('visibilitychange'));await wait(500);R.thanksTheirs=$('#thanksTheirs').textContent;
const st3=await (await fetch('/api/couple',{headers:{'x-couple':code}})).json();R.thanksServer=st3.thanks.map(t=>t.who+':'+t.text).sort().join('/');R.breatheKind=st3.touchKinds.a;
$('#facebar [data-go="charts"]').click();await wait(800);R.noBirths=!!$('#chartBody .todaycard h2')&&!!$('#chartBody .asknow .qq')&&!!document.querySelector('#chartBody .srcwrap');{const ab=[...document.querySelectorAll('#chartBody .btn')].find(b=>b.textContent==='Add birth details');ab&&ab.click();await wait(1400);const fr=$('#birthForm').getBoundingClientRect();R.noBirths=R.noBirths&&!$('#face-base').hidden&&fr.top>-40&&fr.top<innerHeight;}$('#facebar [data-go="day"]').click();await wait(800);
{const st0=await (await fetch('/api/couple',{headers:{'x-couple':code}})).json();const se=st0.settings;se.births={a:{date:'1990-07-04',time:'12:00',place:{name:'Burlington, Vermont, US',lat:44.48,lon:-73.21,tz:'America/New_York'}},b:{date:'1988-12-29',time:'',place:{name:'Portland, Maine, US',lat:43.66,lon:-70.26,tz:'America/New_York'}}};
await post0({action:'settings',settings:se});document.dispatchEvent(new Event('visibilitychange'));await wait(700);
R.tabs0=document.querySelector('#chartTabs .tab.on').textContent;[...document.querySelectorAll('#chartTabs .tab')].find(b=>b.textContent==='You').click();await wait(100);R.tabs=[...document.querySelectorAll('#chartTabs .tab')].map(b=>b.textContent).join('|');R.wheelGlyphs=document.querySelectorAll('#chartBody .wpl').length;R.axes=document.querySelectorAll('#chartBody .wax:not(.dim)').length;${process.env.STOPAT==='chartada'?"$('#facebar [data-go=\"charts\"]').click();await wait(900);throw 'stop';":''}R.overlap=(()=>{const b=[...document.querySelectorAll('#chartBody .wpl,#chartBody .wax')].map(e=>e.getBoundingClientRect());let n=0;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const x=Math.min(b[i].right,b[j].right)-Math.max(b[i].left,b[j].left),y=Math.min(b[i].bottom,b[j].bottom)-Math.max(b[i].top,b[j].top);if(x>1&&y>1)n++;}return n;})();R.year=(document.querySelector('#chartBody .ytitle')||{}).textContent;R.plist=document.querySelectorAll('#chartBody .plist li').length;if(${!!process.env.DUMP}){document.querySelectorAll('#chartBody details').forEach(d=>d.open=true);R.adaText=$('#chartBody').innerText;}R.deepPlanets=document.querySelectorAll('#chartBody .deep details summary .pg').length;R.yearLord=/In the birth chart [\\w ]+ stands in/.test($('#chartBody').textContent);R.ctop=Math.round($('#chartsCard').getBoundingClientRect().top+scrollY);
[...document.querySelectorAll('#chartTabs .tab')].find(b=>b.textContent==='Us').click();await wait(100);R.usPtol=[...document.querySelectorAll('#chartBody details')].some(d=>!d.open&&/An old test/.test(d.textContent))&&!/of 4|of the four/.test($('#chartBody').textContent);R.usToday=[$('#chartBody .todaycard h2').textContent,$('#chartBody .asknow .qq').textContent,$('#chartBody .asknow .btn').textContent].join('|');R.usLeft=/Without Ben's birth time/.test($('#chartBody').textContent);R.plain=document.querySelectorAll('#chartBody .plain b').length;R.syn=document.querySelectorAll('#chartBody .tr').length;R.synLines=document.querySelectorAll('#chartBody .wasp').length;${process.env.STOPAT==='chartus2'?"$('#facebar [data-go=\"charts\"]').click();await wait(900);throw 'stop';":''}if(${!!process.env.DUMP}){document.querySelectorAll('#chartBody details').forEach(d=>d.open=true);R.usText=$('#chartBody').innerText;}R.ptolemy=$('#chartBody').textContent.includes('luminaries happen to be in harmonious aspect');R.lumPairs=[...document.querySelectorAll('#chartBody .deep details')].filter(d=>/An old test/.test(d.textContent))[0].querySelectorAll('.srcs li').length;R.sources=/Carlson, 1985/.test($('#chartBody').textContent)&&/Ertel, 2009/.test($('#chartBody').textContent);${process.env.STOPAT==='chartus'?"document.querySelector('#chartsCard').scrollIntoView();throw 'stop';":''}R.wheelBoth=document.querySelectorAll('#chartBody .wpl').length;
[...document.querySelectorAll('#chartBody button')].find(b=>/composite/.test(b.textContent)).click();await wait(100);R.comp=$('#chartBody').textContent.includes('Composite Sun in')&&document.querySelectorAll('#chartBody .wpl.pc').length===7&&document.querySelectorAll('#chartBody .deep summary .pg').length===7;R.compText=$('#chartBody').textContent;${process.env.STOPAT==='chartcomp'?"$('#facebar [data-go=\"charts\"]').click();await wait(900);document.querySelectorAll('#chartBody .deep details')[1].open=true;throw 'stop';":''}
R.compClean=!/day chart|night chart|Strength|horizon|dignity/i.test(R.compText)&&!/\\ba opposition/.test(R.compText);{const w=$('#chartBody .wheel'),g=w.querySelector('.wpl').getBoundingClientRect();w.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:g.left+g.width/2,clientY:g.top+g.height/2}));R.tap=$('#chartBody .wcap').textContent;}[...document.querySelectorAll('#chartBody button')].find(b=>/Back to us/.test(b.textContent)).click();R.compBack=!!$('#chartBody .todaycard');
R.badText=[R.compText].some(t=>/undefined|NaN|null/.test(t));if(!${!!process.env.DUMP}){delete R.compText;}
[...document.querySelectorAll('#chartTabs .tab')].find(b=>/Ben/.test(b.textContent)).click();await wait(100);R.benNoTime=/no rising sign/.test($('#chartBody').textContent);${process.env.STOPAT==='chartben'?"throw 'stop';":''}
R.skyHasPersonal=[...document.querySelectorAll('#transits .tr b')].map(b=>b.textContent).join('|');
$('#settings').open=true;${process.env.STOPAT==='birthform'?"$('#facebar [data-go=\"base\"]').click();await wait(1100);throw 'stop';":''}const bp=document.querySelector('#birthPeople .bplace');bp.focus();bp.value='Burl';bp.dispatchEvent(new Event('input'));await wait(1500);$('#facebar [data-go="base"]').click();await wait(800);R.fieldW=Math.min(...[...document.querySelectorAll('#birthPeople input')].map(e=>e.getBoundingClientRect().width))/document.querySelector('#birthPeople .bperson').getBoundingClientRect().width;R.radioW=Math.round(document.querySelector('#whoBox input').getBoundingClientRect().width);R.cityHits=[...document.querySelectorAll('#birthPeople .bopt')].map(b=>b.textContent).slice(0,8).join('|');{const fA=document.querySelector('#birthPeople .bperson[data-w="a"]');const opt=[...fA.querySelectorAll('.bopt')].find(b=>/Vermont/.test(b.textContent));opt&&opt.click();
const yA=fA.querySelector('.byear')||fA.querySelector('.bdate');if(yA.type==='number')yA.value='1991';else yA.value='1991-07-04';fA.querySelector('.btime').value='08:30';yA.blur();
document.dispatchEvent(new Event('visibilitychange'));await wait(600);
R.formKept=(fA.isConnected?fA:document.querySelector('#birthPeople .bperson[data-w="a"]')).querySelector('.btime').value;
document.dispatchEvent(new Event('visibilitychange'));await wait(600);document.querySelector('#birthForm button[type=submit]').click();await wait(600);R.saveToast=$('#toast').textContent;
const st4=await (await fetch('/api/couple',{headers:{'x-couple':code}})).json();R.savedBirthA=st4.settings.births&&st4.settings.births.a&&(st4.settings.births.a.date+' '+st4.settings.births.a.time+' '+st4.settings.births.a.place.name);}R.benYear=(()=>{const f=document.querySelector('#birthPeople .bperson[data-w="b"]');return f&&f.querySelector('.byear')?f.querySelector('.byear').value+'|'+f.querySelector('label').textContent:'none';})();bp.blur();$('#settings').open=false;}
$('#facebar [data-go="sky"]').click();await wait(800);R.skyFace=!$('#face-sky').hidden&&$('#face-calendar').hidden&&$('#cubeName').textContent==='The sky';
$('#cubeBtn').click();await wait(100);${process.env.STOPAT==='overview'?"throw 'stop';":''}R.ovCards=document.querySelectorAll('#overview .ovcard').length;R.ovSums=[...document.querySelectorAll('#overview .ovsum')].filter(x=>x.textContent.trim()).length;R.ovCur=(document.querySelector('#overview .ovcard.cur')||{}).dataset;R.ovCur=R.ovCur&&R.ovCur.go;
document.querySelector('#overview .ovcard[data-go="charts"]').click();await wait(800);R.chartsFace=!$('#face-charts').hidden&&$('#overview').hidden;R.slim=document.body.classList.contains('slim')&&(h=>getComputedStyle(h).display!=='none'&&h.getBoundingClientRect().width<=1)(document.querySelector('header h1'));R.footHidden=getComputedStyle(document.querySelector('footer')).display==='none';
{const t=[...document.querySelectorAll('#chartTabs .tab')];R.tabRow=t.length===3&&t.every(x=>x.getBoundingClientRect().right<=innerWidth)&&new Set(t.map(x=>Math.round(x.getBoundingClientRect().top))).size===1;}
R.small=[...document.querySelectorAll('#face-charts .tab,#face-charts summary,#facebar button')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().height<44).length;
{const tb=(x)=>[...document.querySelectorAll('#chartTabs .tab')].find(b=>b.textContent===x);const faceNow=()=>document.querySelector('.face:not([hidden])').dataset.face;
const swipe=async(el)=>{const r=el.getBoundingClientRect(),y=r.top+Math.min(20,r.height/2),tp=(x)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[tp(300)],changedTouches:[tp(300)]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[tp(120)]}));await wait(750);return faceNow();};
tb('Us').click();await wait(100);R.tabSwipe=await swipe(tb('You'));R.cardSwipe=await swipe($('#chartBody .todaycard'));if(faceNow()!=='charts'){$('#facebar [data-go="charts"]').click();await wait(800);}
const q=$('#chartBody .qq').textContent;$('#facebar [data-go="day"]').click();await wait(800);R.dayAsk=$('#askDayQ').textContent===q&&!$('#askDay').hidden&&!$('#askBox').hidden&&$('#askDayS').hidden&&/Today's sky: .+\\..*How it's read: .+Why it counts: .+/.test($('#askDayWhy').textContent);R.askWhy=$('#askDayWhy').textContent;
{const n=$('#skyNote'),g=(q)=>n.querySelector(q).textContent,d=[...document.querySelectorAll('#askDayWhy p')].map(p=>p.textContent.replace(/^[^:]+: /,'')),low=(t)=>t[0].toLowerCase()+t.slice(1);R.skySame=!n.hidden&&!$('#skyAlso').hidden&&d[0]===g('h2')+', '+low(g('.cite'))+'.'&&d[1]===n.querySelectorAll('p')[2].textContent&&d[2]===g('.twhy')&&/^Moon in/.test($('#transits .tr b').textContent)&&!/ (your|Ben's|My) /.test([...document.querySelectorAll('#transits .tr b')].map(b=>b.textContent).join(' '));R.skyNow=n.textContent;
for(const b of [...document.querySelectorAll('#grid button.day:not([disabled])')]){if(b.dataset.k===tk)continue;b.click();await wait(800);R.skyOther=$('#skyNote .keye').textContent+'|'+$('#skyNote').textContent;break;}document.querySelector('#grid button[data-k="'+tk+'"]').click();await wait(800);R.skyBack=n.textContent===R.skyNow;}
const srv=async()=>(await (await fetch('/api/couple',{headers:{'x-couple':code}})).json()).answers.filter(m=>m.who==='a').map(m=>m.q+'|'+m.text).join();const again=async()=>{document.dispatchEvent(new Event('visibilitychange'));await wait(700);};
$('#askShare').click();await wait(200);R.ansEmpty=(await srv())===''&&/Write your answer first/.test($('#toast').textContent);
const ai=$('#askIn');ai.focus();ai.value='A walk with you.';ai.dispatchEvent(new Event('input'));ai.blur();await post0({action:'answer',day:tk,who:'b',q,text:'your SECRET laugh'});await again();
R.ansDraft=ai.value==='A walk with you.'&&(await srv())==='';R.ansSealed=/Ben has answered\\. It opens when you share yours/.test($('#askDayS').textContent)&&!document.body.textContent.includes('SECRET');
$('#facebar [data-go="charts"]').click();await wait(800);R.ansTheirs=/Ben has answered/.test($('#chartBody .asknow').textContent)&&/so that is what we ask about/.test($('#chartBody .asknow').textContent);
$('#chartBody .asknow .btn').click();await wait(1500);R.ansFace=faceNow()==='day'&&document.activeElement===ai;
$('#askShare').click();await wait(700);R.ansServer=(await srv())===q+'|A walk with you.'&&$('#askBox').hidden&&$('#askMineT').textContent==='A walk with you.';R.ansOpen=$('#askTheirsT').textContent==='your SECRET laugh'&&!$('#askTheirs').hidden&&$('#askDayS').hidden;
$('#askEdit').click();await wait(100);ai.value='A long walk.';ai.dispatchEvent(new Event('input'));$('#askShare').click();await wait(700);R.ansEdit=(await srv())===q+'|A long walk.'&&$('#note').value==='from ada';
$('#facebar [data-go="charts"]').click();await wait(800);R.ansBtn=$('#chartBody .asknow .btn').textContent==="See today's answers";
tb('You').click();await wait(100);}
R.brief=!!document.querySelector('#chartBody .brief li');{const d=document.querySelector('#chartBody .deep details:not([open]) .derive');R.derive=d?d.children.length:0;}R.meter=document.querySelectorAll('#chartBody .meter').length;R.ask=document.querySelectorAll('#chartBody .ask').length;
${(process.env.STOPAT||'').startsWith('face:')?"$('#facebar [data-go=\""+process.env.STOPAT.slice(5)+"\"]').click();await wait(900);if("+(!!process.env.OPENP)+"){const t=[...document.querySelectorAll('#chartTabs .tab')][0];t.click();await wait(200);const ds=[...document.querySelectorAll('#chartBody .deep details')].filter(d=>d.querySelector('.derive'));ds[3].open=true;}scrollTo(0,0);throw 'stop';":''}$('#facebar [data-go="day"]').click();await wait(800);R.padFirst=(()=>{const f=$('#face-day');const pd=$('#pad').closest('section'),pr=$('#promptCard');return !!(pd.compareDocumentPosition(pr)&Node.DOCUMENT_POSITION_FOLLOWING);})();R.daySlim=document.body.classList.contains('slim');R.backDay=!$('#face-day').hidden&&document.querySelectorAll('.face:not([hidden])').length===1;
window.print=()=>{R.printed=true};$('#keepOpen').click();await wait(200);${process.env.STOPAT==='keep'?"throw 'stop';":''}R.keepShown=!$('#keepsake').hidden&&$('#app').hidden;R.keepCells=document.querySelectorAll('.kcell').length;R.keepBoth=document.querySelectorAll('.kcell.both').length;R.keepText=$('#keepBody').textContent;R.kpos=[scrollY,$('.kcover').getBoundingClientRect().top,$('.kcover').offsetHeight,$('.ksheet').offsetHeight,$('#keepBody').offsetHeight,document.documentElement.scrollHeight,innerHeight].join(',');R.kfern=$('.kfern').getBoundingClientRect().height;
$('#keepPrint').click();$('#keepBack').click();await wait(100);R.keepBack=!$('#app').hidden&&$('#keepsake').hidden;}

R.pinBeforeTurn=$('#pinnae').children[0].classList.contains('on');$('#facebar [data-go="calendar"]').click();await wait(800);${process.env.STOPAT==='cal'?"throw 'stop';":''}R.calShown=!$('#face-calendar').hidden&&$('#face-day').hidden&&$('#facebar [data-go="calendar"]').getAttribute('aria-current')==='true';R.printAfter=$('#printt').textContent;R.pin1=$('#pinnae').children[0].classList.contains('on');R.pin2=$('#pinnae').children[1].classList.contains('on');R.printLabel=$('#print').getAttribute('aria-label');
const post=(b)=>fetch('/api/couple',{method:'POST',headers:{'content-type':'application/json','x-couple':code},body:JSON.stringify(b)});
await post({action:'touch',who:'b'});document.dispatchEvent(new Event('visibilitychange'));await wait(500);R.beatToast=$('#toast').textContent;R.glow=$('#glow').classList.contains('on');
$('#beat').click();await wait(400);R.sentToast=$('#toast').textContent;
const w=[...document.querySelectorAll('#letters button')].find(b=>/Write to Ben/.test(b.textContent));R.writeBtn=!!w;w&&w.click();await wait(50);
$('#lbody').value='Dear Ben, SEALED-TEXT';$('#lseal').click();await wait(500);R.sealToast=$('#toast').textContent;R.lettersText=$('#letters').textContent;
const b3=new Date(n.getFullYear(),n.getMonth(),n.getDate()+3),o3=b3.getFullYear()+'-'+String(b3.getMonth()+1).padStart(2,'0')+'-'+String(b3.getDate()).padStart(2,'0');
await post({action:'letter',who:'b',opens:o3,tz:b3.getTimezoneOffset(),body:'for ada'});document.dispatchEvent(new Event('visibilitychange'));await wait(500);R.lettersText2=$('#letters').textContent;
const st2=await (await fetch('/api/couple',{headers:{'x-couple':code}})).text();R.leak=st2.includes('SEALED-TEXT')||st2.includes('for ada');R.lettersCount=JSON.parse(st2).letters.length;R.durA=(JSON.parse(st2).marks.find(m=>m.who==='a')||{}).dur;R.touchA=!!JSON.parse(st2).touches.a;
R.noToken=!document.body.textContent.includes('{them}');R.spCard=!$('#specialCard').hidden&&/first year/.test($('#spText').textContent)&&/Day one/.test($('#ptext').textContent)&&!$('#banner').hidden;R.noteUnderPrompt=!!$('#promptCard #notebox');R.media=$('#mkind').textContent+' | '+$('#mlink').textContent+' | '+$('#mlink').getAttribute('href');R.streak=$('#sStreak').textContent;
{const of=window.fetch;window.fetch=()=>Promise.reject(new Error('offline'));$('#eMe').value='Zed';$('#editForm').requestSubmit();await wait(400);R.saveFailToast=$('#toast').textContent;R.nameKept=!document.body.textContent.includes('Zed');window.fetch=of;$('#eMe').value='Ada';}
location.hash='#join-'+code;await wait(900);R.ownInviteToast=$('#toast').textContent;R.whoAfterOwnInvite=JSON.parse(localStorage.getItem('ourdays.couple')).who;R.nextAfter=$('#next').textContent;R.joinShown=!$('#join').hidden;
$('#whoB').checked=true;$('#whoB').dispatchEvent(new Event('change'));await wait(600);R.nextAsB=$('#next').textContent;
$('#whoA').checked=true;$('#whoA').dispatchEvent(new Event('change'));await wait(600);R.whoBack=JSON.parse(localStorage.getItem('ourdays.couple')).who;
{const cur=JSON.parse(await (await fetch('/api/couple',{headers:{'x-couple':code}})).text()).settings;const ds=new Date(n.getFullYear(),n.getMonth(),n.getDate()-10),d5=new Date(ds.getFullYear(),ds.getMonth(),ds.getDate()+4);const f=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
const ns=Object.assign({},cur,{start:f(ds),dates:(cur.dates||[]).filter(x=>x.kind!=='birthday').concat({md:f(d5).slice(5),kind:'birthday',who:'a'})});
await post({action:'settings',settings:ns});document.dispatchEvent(new Event('visibilitychange'));await wait(700);
const g=document.querySelector('#grid button[data-k="'+f(d5)+'"]');R.d5btn=!!g;g&&g.click();await wait(700);
R.fillDay=/Ben/.test($('#ptext').textContent)&&!/\{them\}/.test($('#ptext').textContent);R.fillSelf=/It's your birthday\. Write Ben/.test($('#spText').textContent);R.noToken=!document.body.textContent.includes('{them}');}
{document.querySelector('#facebar button[data-go="charts"]').click();await wait(900);const tb=document.querySelector('#chartTabs .tab');tb&&tb.click();await wait(300);
const ds=[...document.querySelectorAll('#face-charts .deep details')],d=ds[ds.length-1];R.det=!!d;
if(d){const t=d.querySelector('summary').textContent;d.open=true;d.scrollIntoView();await wait(150);const y=window.scrollY;R.detY=y;
document.dispatchEvent(new Event('visibilitychange'));await wait(700);R.sameNode=d.isConnected&&d.open&&Math.abs(window.scrollY-y)<=2;
await post({action:'touch',who:'b'});document.dispatchEvent(new Event('visibilitychange'));await wait(900);
const d2=[...document.querySelectorAll('#face-charts .deep details')].find(x=>x.querySelector('summary').textContent===t);
R.rebuilt=!d.isConnected;R.keptOpen=!!d2&&d2.open;R.scrollKept=Math.abs(window.scrollY-y)<=2;}}
{const link=$('#setMe').value,saved=localStorage.getItem('ourdays.couple');R.meLink=/#me-a-/.test(link);localStorage.removeItem('ourdays.couple');
const fr=document.createElement('iframe');fr.style.cssText='position:fixed;left:-2000px;top:0;width:390px;height:800px';fr.src='/';document.body.append(fr);
for(let i=0;i<50&&!(fr.contentDocument&&fr.contentDocument.querySelector('#haveForm'));i++)await wait(100);await wait(600);
const F=s=>fr.contentDocument.querySelector(s);R.freshSetup=!F('#setup').hidden;
F('#haveLink').value='not a link';F('#haveForm').requestSubmit();await wait(100);R.badLink=!F('#haveErr').hidden;
F('#haveLink').value='  '+link+' ';F('#haveForm').requestSubmit();for(let i=0;i<30&&F('#join').hidden;i++)await wait(100);
R.addDevice=!F('#join').hidden&&/Add this device/.test(F('#joinTitle').textContent)&&/as Ada/.test(F('#joinText').textContent);
F('#joinYes').click();for(let i=0;i<30&&F('#app').hidden;i++)await wait(100);await wait(300);
R.freshOpened=!F('#app').hidden&&JSON.parse(localStorage.getItem('ourdays.couple')||'{}').who==='a';fr.remove();if(saved)localStorage.setItem('ourdays.couple',saved);}
{let got=null;const cw=navigator.clipboard&&navigator.clipboard.write;try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async(items)=>{got=await (await items[0].getType('text/plain')).text();},writeText:async(t)=>{got=t;}}});}catch(e){}
$('#copyWidget').click();for(let i=0;i<150&&!(got!==null&&/Copied/.test($('#toast').textContent));i++)await wait(100);R.widgetCopied=!!got&&got.includes('Scriptable')&&got.includes('await main();')&&/Copied/.test($('#toast').textContent);}
R.pageWide=document.documentElement.scrollWidth>document.documentElement.clientWidth;R.vw=innerWidth;
${process.env.FULLPRINT ? "$('#print').classList.remove('live');document.querySelectorAll('#print .pin').forEach(p=>p.classList.add('on'));$('#wash').setAttribute('opacity','0');document.querySelector('.printcard').scrollIntoView();" : ''}
${process.env.AXE ? "await new Promise(r=>{const sc=document.createElement('script');sc.src='/__axe.js';sc.onload=r;document.head.append(sc);});R.axe={};for(const f of ['day','calendar','together','sky','charts','base']){$('#facebar [data-go=\"'+f+'\"]').click();await wait(800);document.querySelectorAll('.deep details').forEach(d=>d.open=true);const res=await axe.run(document,{resultTypes:['violations']});R.axe[f]=res.violations.map(v=>v.id+'/'+v.impact+'/'+v.nodes.length+' '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' ; '));}" : ''}
}catch(e){R.error=String(e&&e.stack||e)}
const p=document.createElement('pre');p.id='__r';p.hidden=true;p.textContent=JSON.stringify(R);document.body.append(p);if(parent!==window)parent.postMessage(JSON.stringify(R),'*');})();`;
const origListeners = server.listeners('request');
server.removeAllListeners('request');
server.on('request', (req, res) => {
  if (req.url === '/__axe.js' && process.env.AXE) { res.setHeader('Content-Type', 'text/javascript'); return res.end(fs.readFileSync(process.env.AXE)); }
  if (req.url === '/__steps.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(steps); }
  if (req.url === '/__frame') { res.setHeader('Content-Type', 'text/html'); return res.end(`<!DOCTYPE html><body style="margin:0"><iframe src="/__test" style="width:${process.env.FRAME}px;height:${process.env.FRAMEH||1800}px;border:0"></iframe><script>addEventListener('message',e=>{const p=document.createElement('pre');p.id='__r';p.hidden=true;p.textContent=e.data;document.body.append(p)})</script></body>`); }
  if (req.url === '/__test') { const h = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').replace('</body>', '<script>window.addEventListener("load",()=>setTimeout(()=>{const s=document.createElement("script");s.src="/__steps.js";document.body.append(s)},300))</script></body>'); res.setHeader('Content-Type', 'text/html'); return res.end(h); }
  origListeners[0](req, res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${process.env.FRAME ? '__frame' : '__test'}`;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'od-e2e-'));
const width = +(process.env.WIDTH || 390);
const out = await new Promise((resolve) => cp.execFile(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${prof}`, ...(process.env.DPR ? [`--force-device-scale-factor=${process.env.DPR}`] : []), `--window-size=${width},${process.env.HEIGHT || 1800}`, `--virtual-time-budget=${process.env.BUDGET || 60000}`, ...(process.env.SHOT ? [`--screenshot=${process.env.SHOT}`] : ['--dump-dom']), url], { maxBuffer: 1 << 26, timeout: 120000 }, (e, so) => resolve(so || '')));
server.close(); fs.rmSync(prof, { recursive: true, force: true });
if (process.env.SHOT) { console.log('screenshot: ' + process.env.SHOT); process.exit(0); }
const m = /<pre id="__r" hidden="">([\s\S]*?)<\/pre>/.exec(out);
if (!m) { console.log('NO REPORT: the page script failed or the budget ran out'); process.exit(2); }
const R = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
console.log(JSON.stringify(R, null, 1));
const checks = [
  [R.setupShown, 'setup shows on first visit'], [/^\/#join-[A-Za-z0-9_-]{32}$/.test(R.invite || ''), 'invite link made'],
  [/anniversary/i.test(R.banner || ''), 'anniversary banner on a special day'], [/Day 1/.test(R.dayline || ''), 'header says Day 1'],
  [/waiting/.test(R.veiled || ''), 'quote veiled until opened'], [R.quote && R.quote.length > 10 && R.cite, 'quote and citation shown'],
  [/opens when you draw/.test(R.lockedNote || ''), 'their reflection locked before drawing'], [/They drew that way/.test(R.wrongDir || ''), 'same-direction stroke refused'],
  [/made an X/.test(R.toast || ''), 'completing the X celebrates'], [R.both, 'calendar cell shows both lines'], [/from ben/.test(R.theirNote || ''), 'their reflection unlocks after drawing'],
  [R.server === 'a:b:from ada / b:a:from ben', 'server has both lines and both reflections'], [/5 days until Ben's birthday/.test(R.nextBefore || ''), "countdown names Ben's birthday on Ada's phone"],
  [R.whoAfterOwnInvite === 'a' && !R.joinShown && /stays yours/.test(R.ownInviteToast || ''), 'opening your own invite keeps this phone yours'],
  [/Ben's birthday/.test(R.nextAfter || ''), 'countdown unchanged after opening own invite'],
  [/your birthday/.test(R.nextAsB || '') && R.whoBack === 'a', 'phone-owner switch works both ways'],
  [R.sky && /The sky tonight/.test(R.skyWhen || '') && /moon|quarter|crescent|gibbous/i.test(R.moonName || '') && /% lit · Moon in /.test(R.moonSub || '') && /^Moon in /.test(R.transit1 || '') && R.moonPath > 50, 'sky card shows the moon, its sign and transits'],
  [R.mq >= 1, 'new or full moon marked on the calendar'],
  [R.calShown && !R.pinBeforeTurn, 'turning to the calendar face; the leaflet waits until you can see it develop'],
  [R.skyFace && R.ovCards === 8 && R.ovSums === 8 && R.ovCur === 'sky' && R.chartsFace && R.backDay, 'cube: bar turns faces, overview shows eight live cards, one face at a time'],
  [R.seal && R.reveal && R.sealGone, "today's words unfold from a seal"],
  [!R.inkDef && R.padFilter === 'none' && R.gridFilter === 'none', 'every stroke is drawn crisp, with no SVG filter (iOS rasterises filters at low resolution)'],
  [R.gridFilter === 'none', 'calendar cells draw crisp lines, without the ink filter'],
  [R.breathHeld && /^Together/.test(R.breathStatus || ''), 'breathing together when both hold (the pulse itself needs animation frames; checked by eye)'],
  [/^\|Hold to breathe together$/.test(R.breathAfter || '') && R.breatheKind === 'breathe', 'letting go resets, and Ben was invited to breathe'],
  [/Ben appreciated about you/.test(R.thanksTheirs || '') && /how you listened/.test(R.thanksTheirs || '') && R.thanksServer === 'a:your patience/b:how you listened', 'appreciations save and show'],
  [R.keepShown && R.keepCells === 99 && R.keepBoth === 1 && /Day 1/.test(R.keepText || '') && /your patience/.test(R.keepText || '') && /from ben/.test(R.keepText || '') && R.printed && R.keepBack, 'keepsake builds 99 cells, the day, both voices, prints and returns'],
  [R.tabs === 'Us|You|Ben' && R.tabs0 === 'Us' && R.wheelGlyphs === 7 && R.axes === 2 && R.plist === 9 && /house year in \w+, ruled by (the )?\w+/.test(R.year || ''), "Ada's chart: wheel, nine points, profection year"],
  [R.slim && R.footHidden && R.tabRow && R.small === 0, 'iPhone layout: slim header and no footer off the Day face, chart tabs in one row, every tab and row at least 44 px'],
  [R.setupBar, 'setup screen: no face bar or cube button before a calendar exists'],
  [R.padFirst, 'Day face: the drawing pad comes straight after the day\'s words'],
  [R.brief && R.derive >= 4 && R.meter === 7 && R.ask === 7, 'deep reading: In brief, a strength meter, four or more derivation steps and a question for each planet'],
  [R.overlap === 0, 'chart wheel: no planet glyph or AC/MC label overlaps another'],
  [R.deepPlanets === 7 && R.yearLord, "Ada's in-depth reading: seven planets, and where the lord of the year stands"],
  [R.syn >= 1 && R.synLines === Math.min(6, R.syn) && R.wheelBoth === 14, 'together: both rings, the six closest aspects drawn, synastry readings'],
  [R.ptolemy && R.lumPairs === 4 && R.sources, "together: Ptolemy's luminary test with four pairs; sources name Carlson and Ertel"],
  [R.comp && R.compClean && R.compBack && !R.badText, 'composite: opens from Us and returns, seven planets, no day chart or strength score, no undefined text'],
  [/^Composite \w+: \d+° \w+.*\.$/.test(R.tap || ''), 'tapping a planet on the wheel names it'],
  [R.skySame && R.skyBack && /^That day, for you two\|/.test(R.skyOther || '') && !/today|this (morning|afternoon|evening)|tomorrow|yesterday/i.test((R.skyOther || '').replace(/"[^"]*"/g, '')), 'the Sky page opens with the same transit as the daily note, word for word; another day speaks of "that day"'],
  [/^.+\|.+\?\|Answer it$/.test(R.usToday || '') && R.plain === 2 && R.usPtol && R.usLeft, "Us opens on today's contact, a question, one ease and one stretch; the old test is closed and uncounted; a missing birth time is named"],
  [R.ansFace && R.ansServer && R.ansBtn && R.ansEdit, "the question has its own box: shared, kept apart from the note, and can be changed"],
  [R.ansEmpty && R.ansDraft, 'an empty answer is not sent; a draft survives a refresh and stays on this phone'],
  [R.ansSealed && R.ansTheirs && R.ansOpen, "Ben's answer stays sealed until Ada shares hers, then opens"],
  [/You asked each other/.test(R.keepText || '') && /A long walk/.test(R.keepText || '') && /SECRET laugh/.test(R.keepText || ''), 'the question and both answers are in the keepsake'],
  [R.dayAsk, "the Day page shows the same question, and why today's sky chose it"],
  [R.tabSwipe === 'charts' && R.cardSwipe !== 'charts', 'sliding along the chart tabs stays put; the same slide on the card still turns the cube'],
  [R.noBirths, 'before birth details: today, a question, and a button to the form'],
  [R.benNoTime, 'a chart without a birth time says what it cannot show'],
  [/Vermont, US/.test(R.cityHits || ''), 'birth place search finds Burlington, Vermont'],
  [R.fieldW > 0.9 && R.radioW === 20, 'birth fields fill the form width; the phone-owner radios stay small'],
  [R.formKept === '08:30' && /^1991-\d\d-\d\d 08:30 Burlington, Vermont, US$/.test(R.savedBirthA || ''), 'birth details typed into the form survive a background refresh and save'],
  [new RegExp('^1988\\|Year of birth\\s*born ' + (() => { const d = new Date(); d.setDate(d.getDate() + 5); return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); })() + '$').test(R.benYear || ''), "Ben's birth date comes from his birthday; only the year is asked"],
  [R.replay && R.replayBtn, "Ben's line replays when the day opens"],
  [/^0 \/ 99/.test(R.printBefore || '') && /^1 \/ 99/.test(R.printAfter || '') && R.pin1 && !R.pin2 && /1 of 99/.test(R.printLabel || ''), 'print develops one leaflet for the shared X, with the count beside it'],
  [typeof R.durA === 'number', 'your stroke is saved with its timing (the synthetic stroke takes ~0 ms; npm test checks a real value)'],
  [/Ben is thinking of you/.test(R.beatToast || '') && R.glow, "Ben's heartbeat arrives as a glow and a note"],
  [/on its way to Ben/.test(R.sentToast || '') && R.touchA, 'your heartbeat is sent'],
  [R.writeBtn && /Sealed\. It opens on/.test(R.sealToast || '') && /Your letter is sealed/.test(R.lettersText || ''), 'a letter seals'],
  [/Ben sealed a letter for you/.test(R.lettersText2 || '') && R.lettersCount === 2 && !R.leak, "Ben's sealed letter is announced, and no sealed text reaches the phone"],
  [R.d5btn && R.fillDay && R.fillSelf && R.noToken, 'prompts name the other person on each phone; the birthday person gets their own prompt'],
  [R.spCard, 'a special day keeps its own numbered words and adds the special card beside them'],
  [R.noteUnderPrompt, 'the reflection sits under the prompt it answers'],
  [/^Look · about a minute \| See it \| https:\/\/(?!en\.wikipedia)/.test(R.media || ''), 'the media card names how to take it in and links to the work itself'],
  [R.streak === '1', 'the streak counts days you both crossed off'],
  [/didn.t save/.test(R.saveFailToast || '') && R.nameKept, 'a failed settings save says so and changes nothing'],
  [R.det && R.detY > 300 && R.sameNode, 'a refresh with nothing new leaves the page untouched: open section stays open, no scroll'],
  [R.rebuilt && R.keptOpen && R.scrollKept, 'a refresh with news redraws without closing open sections or moving the page'],
  [R.meLink && R.freshSetup && R.badLink && R.addDevice && R.freshOpened, 'a fresh Home Screen app opens your calendar from the pasted phone link, as you'],
  [R.widgetCopied, 'Settings copies the whole widget script in one tap'],
  [!R.pageWide, 'no sideways scroll'], [!R.error, 'no script error']
];
let f = 0; for (const [ok, label] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok) f++; }
process.exit(f ? 1 : 0);
