// Самодостатня HTML-презентація. Горизонтальні слайди 16:9 та рухома верстка на телефоні.
import { STAGES } from './stages.js';
import { exOf, exDone, exStars } from './ex-core.js';
import { logoSvg } from './logo.js';
import { finaleData, finaleHead } from './finale.js';
import { plural } from './sim.js';
import { esc } from './ui.js';
import { themeOf, mix } from './deck-theme.js';

/* ═════════ дані ═════════ */
const SKIP = /^(img|imgS|imgO|tab|id|seed|c1|c2|fg|mono|font|layout|shape|sym|style|bg|ed|ang|scale|upper|track|useImg|imgFit|useMono|t|n|sel|open)$/;
function said(S, e) {
  const d = S.s.ex?.d?.[e.id], out = [];
  if (e.id === 'usp') {
    const gain = d?.[d.pick]?.gain;
    return typeof gain === 'string' && gain.trim() ? [gain.trim()] : [];
  }
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 2 || out.length >= 2) return;
    for (const [k, v] of Array.isArray(o) ? o.entries() : Object.entries(o)) {
      if (out.length >= 2) return;
      if (typeof v === 'string') { const t = v.trim(); if (!SKIP.test(String(k)) && t.length >= 14 && t.length <= 300 && !/^(data:|#|https?:)/.test(t) && /\s/.test(t) && !out.includes(t)) out.push(t); }
      else if (v && typeof v === 'object') walk(v, depth + 1);
    }
  };
  walk(d, 0);
  return out;
}
// знімок міста з екрана гри (є лише коли відкрита головна з містом)
function cityShot() {
  try { const c = document.querySelector('canvas.lv-city'); if (c && c.width > 300 && c.height > 200) { const u = c.toDataURL('image/jpeg', .84); return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u) ? u : ''; } } catch { /* полотно недоступне */ }
  return '';
}

export function deckData(S) {
  const s = S.s, sim = !!s.flags.simStarted && s.history.length > 0;
  const stages = STAGES.map((st, i) => {
    const ex = exOf(i).map(e => ({ id: e.id, t: e.t, done: exDone(S, e.id), stars: exStars(S, e.id), said: exDone(S, e.id) ? said(S, e) : [] }));
    return { i, t: st.t, long: st.long, topics: st.topics || [], ex, done: ex.filter(e => e.done).length, mast: ex.filter(e => e.stars >= 3).length, total: ex.length,
      quotes: ex.flatMap(e => e.said.slice(0, 1).map(q => ({ from: e.t, q }))).slice(0, 2) };
  });
  const logoD = s.ex?.d?.logo, mk = s.company.mk ? { ...s.company.mk, sym: s.company.sym } : null;
  const c1 = mk?.c1 || logoD?.c1 || s.company.color, c2 = mk?.c2 || logoD?.c2 || '';
  const all = stages.flatMap(st => st.ex);
  return { company: s.company.name, founder: s.founder.name, group: s.founder.group || '', idea: S.I.t, date: new Date().toLocaleDateString('uk-UA', { dateStyle: 'long' }),
    th: themeOf(c1, c2), mark: mk ? logoSvg(mk, { layout: 'mark', uid: 'deck' }) : '', initial: (s.company.name || 'С').trim().slice(0, 1).toUpperCase(), tag: logoD?.tag || '',
    usp: all.find(e => e.id === 'usp')?.said[0] || '', naming: all.find(e => e.id === 'naming')?.said[0] || '',
    stages, exDone: stages.reduce((a, x) => a + x.done, 0), exAll: stages.reduce((a, x) => a + x.total, 0),
    fmt: s.flags.format || '', sim: sim ? finaleData(S) : null, city: sim ? cityShot() : '', ended: s.over?.kind || '' };
}

/* ═════════ стилі ═════════ */
const questions = [
  'Яку проблему розв’язує наш продукт?',
  'Для кого ми створюємо бренд?',
  'Чому клієнти оберуть саме нас?',
  'Яка ціна покриє витрати й дасть прибуток?',
  'Де знайти гроші на розвиток?',
  'Як про нас дізнаються перші клієнти?',
  'Хто за що відповідає в команді?',
  'Як знайти замовника для своїх послуг?',
  'Як приймати оплату й залучати інвестиції?',
  'Як захистити назву компанії та дані клієнтів?'
];
const THEME = t => `:root{--muted:${mix(t.ink,"#ffffff",.27)};--depth:${mix(t.c1,"#242044",.66)};--night:${mix(t.ink,"#151435",.65)};--glow:${mix(t.c1,"#6451db",.51)};--flare:${mix(t.c2,"#f78cd3",.48)};--c1:${t.c1};--c2:${t.c2};--ink:${t.ink};--paper:${t.paper};--mk:${t.mk};--acc:${t.acc};--acc-ink:${t.accInk};--n1:${t.n1};--n2:${t.n2};--hand:${t.hand};--grey:${t.grey};--line:${t.line}}`;
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;overflow:hidden;background:#101020;font:400 36px/1.32 'Golos Text',system-ui,sans-serif;color:var(--ink)}
.stage{position:fixed;left:50%;top:50%;width:1920px;height:1080px;overflow:hidden;background:var(--paper)}
.slide{position:absolute;inset:0;display:grid;grid-template-rows:78px 1fr 56px;padding:52px 108px 36px;gap:30px;background:#fff;visibility:hidden;opacity:0;transition:opacity .32s,visibility 0s .32s;overflow-wrap:anywhere}
.slide.on{visibility:visible;opacity:1;transition:opacity .32s}
.slide>*{min-width:0;min-height:0}
.top,.foot{display:flex;justify-content:space-between;align-items:center;gap:40px;font:550 27px/1.2 Rubik,sans-serif}
.top{border-bottom:2px solid var(--line);padding-bottom:20px}
.top span:first-child,.label{color:var(--hand);font:700 27px/1.22 Rubik,sans-serif;letter-spacing:.065em;text-transform:uppercase}
.foot{font-size:24px;color:var(--muted)}
.foot span:last-child{white-space:nowrap;font-variant-numeric:tabular-nums}
.ruler{position:absolute;bottom:0;width:100%;height:10px;background:var(--line)}
.ruler i{display:block;height:100%;background:var(--hand);transition:width .4s}
.content{display:flex;flex-direction:column;justify-content:center;gap:44px;font-size:42px}
.on .content{animation:rise .46s cubic-bezier(.18,.8,.32,1)}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}
h1,h2,h3,strong,b{font-family:Rubik,system-ui,sans-serif;line-height:1.06;letter-spacing:-.035em}
h1{font-size:4em;line-height:1.03}
h2{font-size:2.24em;font-weight:740;text-wrap:balance}
p{line-height:1.32}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:90px;align-items:center}
.dark{background:linear-gradient(0deg,#08051e75,transparent 23%,transparent 77%,#08051e75),radial-gradient(ellipse 48% 77% at 86% 22%,var(--glow),transparent 98%),radial-gradient(ellipse 60% 74% at 94% 108%,var(--flare),transparent 100%),var(--night);color:white}
.dark .top{border-color:#ffffff54}
.dark .top span:first-child,.dark .label,.dark .foot{color:white}
.dark .foot{font-weight:450}
.hero{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:72px}
.hero p{font-size:1.24em;margin-top:.58em}
.byline{font:500 .88em Rubik,sans-serif;margin-top:2.4em}
.logo{display:grid;place-items:center;aspect-ratio:1;align-self:center;width:88%;justify-self:center;transform:rotate(8deg);filter:drop-shadow(0 30px 30px #100d3638)}
.logo svg{display:block;width:100%;height:auto;max-height:570px}
.logo b{display:grid;place-items:center;background:var(--mk);color:var(--ink);width:100%;height:100%;font-size:8em;border-radius:26%}
.on .hero .logo{animation:lift .85s cubic-bezier(.2,.85,.3,1.15)}
@keyframes lift{from{transform:translateY(65px) rotate(-12deg) scale(.84);opacity:0}}
.tint{background:linear-gradient(110deg,var(--paper) 20%,#fff 90%)}
.route{display:grid;grid-template-rows:repeat(5,1fr);grid-auto-flow:column;grid-auto-columns:1fr;column-gap:96px}
.route div,.events div,.awards div{display:flex;gap:28px;align-items:center;padding:.54em 0;border-top:2px solid var(--line)}
.route b,.events b,.awards b{color:var(--hand);font-size:1.08em}
.route small{margin-left:auto;white-space:nowrap;color:var(--muted);font-size:.8em}
.chapter{grid-template-columns:39% 1fr;gap:88px}
.feature{background:linear-gradient(112deg,var(--night) 15%,var(--depth) 105%);color:white}
.feature .top,.feature blockquote+blockquote{border-color:#ffffff50}
.feature :is(.chapter p,.work,.work b,.top span:first-child,.foot){color:#fff}
.feature :is(.label,.number){color:var(--mk)}
.feature .number{font-size:4.6em}
.chapter h2{font-size:1.82em}
.hero h1,.brand h2{overflow-wrap:normal}
.hero h1,.brand h2,.chapter h2{word-break:normal}
.number{font:800 3.75em/1 Rubik,sans-serif;letter-spacing:-.065em;color:var(--hand);margin-bottom:.16em}
.chapter p{font-size:.91em;margin-top:.7em;color:var(--muted)}
blockquote{font-size:1.06em;line-height:1.28;font-weight:500}
blockquote+blockquote{margin-top:.82em;border-top:2px solid var(--line);padding-top:.82em}
blockquote .label{display:block;margin-bottom:14px;letter-spacing:.03em}
.work{font-size:.75em;line-height:1.37;color:var(--muted);margin-top:1.4em}
.work b{color:var(--ink);display:block;margin-bottom:10px;letter-spacing:0}
.topics{padding-left:1em;line-height:1.6}
.topics li::marker{color:var(--hand)}
.brand{grid-template-columns:36% minmax(0,1fr)}
.brand .logo{transform:none;width:76%}
.brand p{margin-top:.6em}
.palette{display:flex;gap:40px;margin-top:1.35em}
.palette div{flex:1;font:500 .68em Rubik,sans-serif}
.palette i{display:block;height:64px;margin-bottom:14px;box-shadow:inset 0 0 0 2px #0002}
.city{grid-template-columns:1fr 30%;gap:60px}
.city img{display:block;width:100%;box-shadow:0 26px 54px #0002;border-radius:24px}
.city b,.chart b{display:block;font-size:1.85em}
.city p+p{margin-top:1em}
.chart h3{font-size:1em;margin-bottom:.3em}
.chart svg{width:100%;display:block;margin:44px 0 22px;overflow:visible}
.chart p{display:flex;justify-content:space-between;font-size:.75em;color:var(--muted)}
.draw{stroke-dasharray:1;stroke-dashoffset:1}
.on .draw{animation:trace 1.2s ease-out forwards}
@keyframes trace{to{stroke-dashoffset:0}}
.events,.awards{display:grid;grid-template-columns:1fr 1fr;column-gap:74px;font-size:.94em}
.events b{flex:none;font-size:.83em}
.awards{font-size:.84em}
.awards .pending{color:var(--muted)}
.decision{display:grid;grid-template-columns:38% 1fr;gap:60px;padding-top:.6em;border-top:2px solid var(--line)}
.decision small{display:block;color:var(--muted);font-size:.82em;margin-top:.35em}
.score b{font-size:3em;color:var(--hand)}
.score p{margin-top:1em;font-size:.88em}
.ranking p{display:flex;justify-content:space-between;font-size:.9em}
.ranking div+div{margin-top:.8em}
.ranking i{display:block;height:16px;background:var(--line);margin-top:14px}
.ranking i span{display:block;height:100%;background:var(--hand);transform-origin:left}
.on .ranking i span{animation:fill .8s ease-out}
@keyframes fill{from{transform:scaleX(0)}}
.steps{padding-left:1.6em}.steps li{padding-left:.5em;margin-top:.55em}
.steps li::marker{color:var(--hand);font-weight:750}
.cf{position:absolute;top:-40px;width:18px;height:10px;opacity:0;z-index:4;animation:fall var(--t,4s) var(--w,0s) cubic-bezier(.3,.5,.6,1) forwards}
@keyframes fall{0%{opacity:1;transform:translateY(0) rotate(0)}100%{opacity:1;transform:translateY(1200px) translateX(var(--x,0)) rotate(var(--r,540deg))}}
.ui{position:fixed;right:18px;bottom:14px;display:flex;gap:8px;z-index:5;font:600 13px 'Golos Text',sans-serif;transition:opacity .4s}.ui.idle{opacity:0}.ui.idle:has(:focus-visible){opacity:1}.ui button{border:2px solid var(--ink);background:var(--paper);border-radius:10px;padding:6px 12px;cursor:pointer;font:inherit;color:var(--ink)}.ui button:hover{background:var(--mk)}
.ov{position:fixed;inset:0;background:rgba(15,15,16,.9);z-index:9;display:none;overflow:auto;padding:40px}.ov.show{display:block}.ov ol{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;max-width:1500px;margin:0 auto}
.ov li button{width:100%;text-align:left;border:0;border-radius:12px;padding:16px 18px;background:var(--paper);cursor:pointer;font:700 17px 'Golos Text',sans-serif;color:var(--ink);min-height:86px}.ov li button small{display:block;font:600 12px Rubik,sans-serif;letter-spacing:.14em;color:var(--grey);margin-bottom:6px}.ov li button:hover,.ov li.cur button{background:var(--mk)}
.ui{right:50%;transform:translateX(50%);white-space:nowrap;gap:4px}
.ui button{min-height:40px;border:1px solid #bbb9d0;background:#fff;color:var(--night);box-shadow:0 3px 12px #100c291c}
.ui.idle:not(:has(:focus-visible)){pointer-events:none}
.ov li button small{color:var(--muted)}
.ov .close{position:sticky;top:0;display:block;margin:0 0 18px auto;padding:12px 20px;font:600 17px Rubik,sans-serif;cursor:pointer}
@media screen and (max-aspect-ratio:1/1){
.stage{inset:0;width:100%;height:100%;transform:none!important}
.slide{display:none;padding:24px 6vw 82px;overflow-y:auto;grid-template-rows:auto 1fr auto;gap:32px}
.slide.on{display:grid}
.top,.foot,.label,.top span:first-child{font-size:clamp(13px,2.7vw,22px);gap:12px;letter-spacing:0}
.content{min-height:auto;font-size:clamp(18px,4.5vw,32px)!important;gap:28px}
.split,.events,.awards,.decision{grid-template-columns:minmax(0,1fr);align-content:center}
.feature .number{font-size:2.7em}
.route{display:block}
.route div,.awards div,.events div{gap:12px}
.decision{gap:10px}
.hero h1{font-size:clamp(30px,9vw,80px)}
.hero h1,.brand h2{overflow-wrap:anywhere}
.chapter h2{font-size:min(1.82em,9.5vw)}
.hero .logo,.brand .logo{width:54%}
.logo b{font-size:4em}
.byline{margin-top:1.4em}
.number{font-size:2.7em}
.chart svg{margin:22px 0 14px}
.city p+p{margin-top:.45em}
.ranking i{height:9px;margin-top:6px}
.ruler{height:5px}
.ui{width:100%;justify-content:center;font-size:12px}
.ui button{padding:4px 8px}
.ov{padding:16px}
}
@media(prefers-reduced-motion:reduce),print{*,.on .content{animation:none!important;transition:none!important;stroke-dashoffset:0!important}.cf{display:none}}
@page{size:1920px 1080px;margin:0}
@media print{
html,body,.stage{height:auto;overflow:visible;position:static;transform:none!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.slide{display:grid;visibility:visible;opacity:1;position:relative;height:1080px;break-after:page}
.slide:last-of-type{break-after:auto}
.ui,.ov,.ruler{display:none!important}
}
`;
const JS = `(function(){var st=document.querySelector('.stage'),sl=[].slice.call(document.querySelectorAll('.slide')),cur=0,ov=document.querySelector('.ov'),bar=document.getElementById('bar'),rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function fit(){var k=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform='translate(-50%,-50%) scale('+k+')'}
function count(el){if(rm)return;el.querySelectorAll('[data-count]').forEach(function(n){var to=+n.getAttribute('data-count'),suf=n.getAttribute('data-suf')||'',t0=performance.now();(function f(t){var p=Math.min(1,(t-t0)/850),e=1-Math.pow(1-p,3);n.textContent=Math.round(to*e).toLocaleString('uk-UA')+suf;if(p<1)requestAnimationFrame(f)})(t0)})}
function confetti(el){if(rm||!el.hasAttribute('data-confetti'))return;var c=(el.getAttribute('data-confetti')||'').split(',');el.querySelectorAll('.cf').forEach(function(n){n.remove()});for(var i=0;i<90;i++){var p=document.createElement('i');p.className='cf';p.style.left=Math.round(Math.random()*1900)+'px';p.style.background=c[i%c.length];p.style.setProperty('--w',(Math.random()*1.6).toFixed(2)+'s');p.style.setProperty('--t',(3+Math.random()*2.5).toFixed(2)+'s');p.style.setProperty('--x',Math.round(Math.random()*240-120)+'px');p.style.setProperty('--r',Math.round(300+Math.random()*600)+'deg');p.style.borderRadius=Math.random()<.4?'50%':'2px';el.appendChild(p)}}
function go(i,quiet){i=Math.max(0,Math.min(sl.length-1,i));sl.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('before',k<i);s.classList.toggle('after',k>i)});cur=i;sl[i].scrollTop=0;bar.style.width=(sl.length>1?(i+1)/sl.length*100:100)+'%';if(!quiet){try{history.replaceState(null,'','#'+(i+1))}catch{location.hash=i+1}}count(sl[i]);confetti(sl[i]);ovbuild()}
function ovbuild(){var l=ov.querySelector('ol');l.innerHTML='';sl.forEach(function(s,k){var li=document.createElement('li');if(k===cur)li.className='cur';var b=document.createElement('button');var sm=document.createElement('small');sm.textContent=(k+1)+' / '+sl.length;b.appendChild(sm);b.appendChild(document.createTextNode(s.getAttribute('data-title')||''));b.onclick=function(){ov.classList.remove('show');go(k)};li.appendChild(b);l.appendChild(li)})}
function fs(){if(document.fullscreenElement){document.exitFullscreen()}else{document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()}}

function typeset(printing){
  if(printing!==true && matchMedia('screen and (max-aspect-ratio:1/1)').matches){
    st.querySelectorAll('h1,h2').forEach(function(h){h.style.fontSize='';h.style.overflowWrap=''});
    return;
  }
  sl.forEach(function(s){
    var box=s.querySelector('.content'),size=42;
    box.style.fontSize=size+'px';
    var title=box.querySelector('h1,h2');
    if(title){
      title.style.fontSize='';title.style.overflowWrap='';
      var ratio=parseFloat(getComputedStyle(title).fontSize)/size;
      while(title.scrollWidth>title.clientWidth+1 && ratio>1.2) title.style.fontSize=(ratio-=.08)+'em';
      if(title.scrollWidth>title.clientWidth+1)title.style.overflowWrap='anywhere';
    }
    while(size>19 && (box.scrollHeight>box.clientHeight+1 || box.scrollWidth>box.clientWidth+1)) box.style.fontSize=(--size)+'px';
  });
}
fit();typeset();document.fonts.ready.then(typeset);
addEventListener('resize',fit);
matchMedia('(max-aspect-ratio:1/1)').addEventListener('change',typeset);
addEventListener('beforeprint',function(){typeset(true)});
ov.querySelector('.close').onclick=function(){ov.classList.remove('show')};

addEventListener('keydown',function(e){if(e.target.closest?.('button')&&(e.key==='Enter'||e.key===' '))return;if(ov.classList.contains('show')&& !['Escape','O','o','Щ','щ'].includes(e.key))return;if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '||e.key==='Enter'){e.preventDefault();go(cur+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'||e.key==='Backspace'){e.preventDefault();go(cur-1)}else if(e.key==='Home'){go(0)}else if(e.key==='End'){go(sl.length-1)}else if(e.key==='f'||e.key==='F'||e.key==='а'||e.key==='А'){fs()}else if(e.key==='o'||e.key==='O'||e.key==='щ'||e.key==='Щ'){ov.classList.toggle('show')}else if(e.key==='Escape'){ov.classList.remove('show')}});
var ui=document.querySelector('.ui'),tm=0;function wake(){ui.classList.remove('idle');clearTimeout(tm);tm=setTimeout(function(){ui.classList.add('idle')},3200)}addEventListener('mousemove',wake);addEventListener('keydown',wake);addEventListener('touchstart',wake,{passive:true});wake();
var x0=null,y0=0;addEventListener('touchstart',function(e){x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;if(!ov.classList.contains("show")&&Math.abs(dx)>Math.max(50,Math.abs(e.changedTouches[0].clientY-y0)))go(cur+(dx<0?1:-1));x0=null});
st.addEventListener('click',function(e){if(matchMedia('(max-aspect-ratio:1/1)').matches||window.getSelection().toString())return;if(e.clientX>innerWidth/2)go(cur+1);else go(cur-1)});
document.getElementById('b-prev').onclick=function(){go(cur-1)};document.getElementById('b-next').onclick=function(){go(cur+1)};document.getElementById('b-ov').onclick=function(){ov.classList.toggle('show')};document.getElementById('b-fs').onclick=fs;
ov.addEventListener('click',function(e){if(e.target===ov)ov.classList.remove('show')});
var h=parseInt(location.hash.slice(1),10);go(h>0?h-1:0,true)})();`;

/* ═════════ слайди ═════════ */
const pad = n => String(n).padStart(2, '0');
const nn = (n, suf = '') => `<span data-count="${Math.round(n)}" data-suf="${esc(suf)}">${Math.round(n).toLocaleString('uk-UA')}${esc(suf)}</span>`;
const short = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' млн' : a >= 1e3 ? Math.round(a / 1e3) + ' тис.' : Math.round(a)); };
const line = (series, w, h, color) => {
  if (series.length < 2) return '';
  const xs = series.map(p => p.w), vs = series.map(p => p.v), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs);
  const X = v => (v - x0) / Math.max(1, x1 - x0) * w, Y = v => h - 10 - (v - lo) / (hi - lo) * (h - 20);
  return `<polyline class="draw" pathLength="1" fill="none" stroke="${color}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" points="${series.map(p => `${X(p.w).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>`;
};
const area = (series, w, h) => {
  if (series.length < 2) return '';
  const xs = series.map(p => p.w), vs = series.map(p => p.v), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs);
  const X = v => (v - x0) / Math.max(1, x1 - x0) * w, Y = v => h - 10 - (v - lo) / (hi - lo) * (h - 20);
  return `<path class="fadein" d="M0,${h} ${series.map(p => `L${X(p.w).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')} L${w},${h} Z" fill="var(--mk)" opacity=".75"/>`;
};
function chart(title, data, unit = '') {
  if (!data.length) return '';
  const start = data[0], end = data.at(-1);
  const label = x => 'Тиждень ' + x.w;
  const fmt = x => Math.round(x.v).toLocaleString('uk-UA') + unit;
  return `<div class="chart"><h3>${title}</h3><b>${fmt(end)}</b>${data.length > 1 ? `<svg viewBox="0 0 800 270" aria-hidden="true">${area(data,800,270)}${line(data,800,270,'var(--hand)')}</svg>
    <p><span>${label(start)} · ${fmt(start)}</span><span>${label(end)}</span></p>` : `<p>${label(end)}</p>`}</div>`;
}

export function deckSlides(d) {
  const slides = [], f = d.sim;
  const add = (title, section, info, html, layout = '', theme = '', extra = '') => {
    slides.push({ title, theme, extra, html:`<header class="top"><span>${esc(section)}</span><span>${esc(info)}</span></header><div class="content ${layout}">${html}</div>` });
  };
  const logo = id => `<div class="logo" aria-hidden="true">${d.mark ? d.mark.replace(/([gk])deck(?=[")])/g,'$1deck'+id) : `<b>${esc(d.initial)}</b>`}</div>`;
  const author = [d.founder,d.group].filter(Boolean).map(esc).join(' · ');
  const people = d.fmt === 'physical' ? 'Покупці' : 'Платні клієнти';
  const format = d.fmt === 'physical' ? 'Фізичний бізнес' : 'Онлайн-бізнес';
  add('Титул','Edvault / Симулятор стартапу',d.date,
    `<div><h1>${esc(d.company)}</h1><p>${esc(d.idea)}</p><div class="byline">${author}</div></div>${logo(1)}`, 'split hero','dark');

  add('Карта шляху','Мій шлях',`Виконано ${d.exDone} з ${d.exAll} вправ`,
    `<h2>Від ідеї до компанії</h2><div class="route">${d.stages.map((s,i)=>`<div><b>${pad(i+1)}</b>${esc(s.t)}<small>${s.done} з ${s.total}</small></div>`).join('')}</div>`,'','tint');

  d.stages.forEach((s,i) => {
    const names = s.ex.filter(e=>s.mast ? e.stars>=3 : e.done).map(e=>esc(e.t));
    const quotes = s.quotes.filter((q,k,list)=>list.findIndex(v=>v.q===q.q)===k);
    const details = quotes.length ? quotes.map(q=>`<blockquote><span class="label">${esc(q.from)}</span>«${esc(q.q)}»</blockquote>`).join('')
      : `<ul class="topics">${s.topics.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`;
    add(`Етап ${i+1}. ${s.t}`,`Етап ${i+1} з ${d.stages.length}`,`Виконано ${s.done} з ${s.total} вправ`,
      `<div><div class="number" aria-hidden="true">${pad(i+1)}</div><h2>${esc(s.t)}</h2><p>${esc(questions[i] || s.long)}</p></div>
      <div>${details}${names.length ? `<div class="work"><b>${s.mast ? 'Вправи на три зірки' : 'Виконані вправи'}</b>${names.join(' · ')}</div>` : ''}</div>`, 'split chapter',i%3===2?'feature':i%2?'tint':'');
    if (i === 2) add('Наш бренд','Наш бренд','Логотип і кольори',
      `${logo(2)}<div><h2>${esc(d.company)}</h2>${d.tag ? `<p>${esc(d.tag)}</p>` : ''}
      ${d.usp && d.usp !== d.tag ? `<div class="work"><b>Перевага для клієнта</b>${esc(d.usp)}</div>` : ''}
      <div class="palette">${[d.th.c1,d.th.c2].map(c=>`<div><i style="background:${c}"></i>${c.toUpperCase()}</div>`).join('')}</div></div>`, 'split brand','tint');
  });

  if (f) {
    const weeks = f.weeks + ' ' + plural(f.weeks,'тиждень','тижні','тижнів');
    const value = f.kind === 'bankrupt' ? 'Компанія закрилася' : short(f.val) + ' ₴';
    add('Симуляція','Симуляція',format,
      `<div><h1>${weeks}</h1><p>${esc(d.company)}</p></div><div><h2>${value}</h2>${f.kind==='bankrupt'?'':'<p>Оцінка компанії</p>'}</div>`, 'split','dark');
    if (d.city) add('Наше місто', 'Наше місто', format,
      `<img alt="Місто компанії" src="${d.city}"><div><p><b>${nn(f.paid)}</b>${people}</p><p><b>${nn(f.team)}</b>Людей у команді</p><p><b>${nn(f.weeks)}</b>Тижнів у грі</p></div>`, 'split city','tint');
    add('Гра в цифрах','Результати',`У команді ${f.team} ${plural(f.team,'людина','людини','людей')}`,
      `<h2>Бізнес у цифрах</h2><div class="split">${chart('Гроші на рахунку', f.charts.cash,' ₴')}${chart(people, f.charts.paid)}</div>`);
    if (f.moments.length) add('Ключові моменти','Історія компанії',weeks,
      `<h2>Ключові моменти</h2><div class="events">${f.moments.slice(0,6).map(m=>`<div><b>Тиждень ${m.w}</b>${esc(m.t)}</div>`).join('')}</div>`,'','tint');
    for(let i=0;i<f.decisions.length;i+=2) {
      const list = f.decisions.slice(i,i+2);
      add('Мої рішення · '+(i/2+1),'Симуляція',format,`<h2>Мої рішення</h2>${list.map(m=>`<div class="decision"><div><div class="label">Тиждень ${m.w}</div><h3>${esc(m.t)}</h3></div><p>${esc(m.c)}${m.r?`<small>${esc(m.r)}</small>`:''}</p></div>`).join('')}`);
    }
    add('Досягнення','Досягнення',weeks,
      `<h2>Відкрито ${f.ach} з ${f.achAll} досягнень</h2><div class="awards">${f.achList.map(a=>`<div class="${a.got?'':'pending'}"><b>${a.got?'★':'☆'}</b>${esc(a.t)}</div>`).join('')}</div>`,'','tint');
    const [title,desc] = d.ended ? finaleHead(f) : ['Поточний результат', 'Симуляція триває. Оцінка змінюється після кожного тижня.'];
    add('Підсумок','Підсумок',title,`<div class="score"><b>${f.score} зі 100</b><h3>Оцінка ${esc(f.grade)}</h3><p>${esc(desc)}</p></div>
      <div class="ranking">${f.scores.map(x=>`<div><p>${esc(x.k)}<strong>${x.v}</strong></p><i><span style="width:${x.v}%"></span></i></div>`).join('')}</div>`,'split');
    if (f.advice.length) add('Наступні кроки','Підсумок',format,`<h2>Що можна покращити</h2><ol class="steps">${f.advice.map(a=>`<li>${esc(a)}</li>`).join('')}</ol>`,'','tint');
  }
  add('Дякую','Edvault / Симулятор стартапу',d.date,
    `<div><h1>Дякую!</h1><p>Які у вас запитання?</p><div class="byline">${author}</div></div>${logo(3)}`,'split hero','dark',`data-confetti="${d.th.mk},${d.th.acc},${d.th.c1},#ffffff"`);
  return slides;
}

export function deckHtml(d, fontCss = '') {
  const sl = deckSlides(d), total = sl.length;
  const body = sl.map((s, i) => `<section class="slide ${s.theme}" ${s.extra} data-title="${esc(s.title)}" aria-label="${esc(s.title)}">${s.html}<div class="foot"><span>${esc(d.company)}</span><span>${i + 1} / ${total}</span></div></section>`).join('');
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.company)}: мій шлях</title><style>${fontCss}${THEME(d.th)}${CSS}</style></head><body>
<main class="stage" aria-live="polite">${body}<div class="ruler" aria-hidden="true"><i id="bar"></i></div></main>
<div class="ui" role="toolbar" aria-label="Керування презентацією"><button id="b-prev" type="button" aria-label="Назад">←</button><button id="b-next" type="button" aria-label="Далі">→</button><button id="b-ov" type="button">Огляд (O)</button><button id="b-fs" type="button">На весь екран (F)</button></div>
<div class="ov" role="dialog" aria-label="Огляд слайдів"><button type="button" class="close">Закрити ×</button><ol></ol></div><script>${JS}</script></body></html>`;
}

// шрифти вбудовуємо в файл, щоб презентація виглядала однаково без інтернету
async function fontCss() {
  const F = [['Rubik', '300 900', 'rubik-cyr', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'], ['Rubik', '300 900', 'rubik-lat', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'],
    ['Golos Text', '400 900', 'golos-cyr', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'], ['Golos Text', '400 900', 'golos-lat', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215']];
  const out = [];
  for (const [fam, w, file, range] of F) {
    try {
      const r = await fetch(new URL(`../fonts/${file}.woff2`, import.meta.url)); if (!r.ok) continue;
      const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      out.push(`@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/woff2;base64,${btoa(s)}) format('woff2');unicode-range:${range}}`);
    } catch { /* без шрифта: системний запасний */ }
  }
  return out.join('');
}
export async function deckFile(S) {
  const d = deckData(S), html = deckHtml(d, await fontCss());
  const name = 'prezentatsiya-' + (d.company || 'startup').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() + '.html';
  return { name, blob: new Blob([html], { type: 'text/html;charset=utf-8' }), slides: deckSlides(d).length };
}

// ZIP з одним самодостатнім HTML. Якщо браузер не стискає deflate-raw,
// записуємо ті ж байти методом STORE. Обидва формати відкриваються офлайн.
export async function deckArchive(S) {
  const deck = await deckFile(S);
  const filename = new TextEncoder().encode('presentation.html');
  const source = new Uint8Array(await deck.blob.arrayBuffer());
  let crc = 0xffffffff;
  for (const byte of source) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  let payload = deck.blob, method = 0;
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = deck.blob.stream().pipeThrough(new CompressionStream('deflate-raw'));
      payload = await new Response(stream).blob();
      method = 8;
    } catch { /* STORE */ }
  }
  // Спільна частина локального заголовка й запису каталогу (little-endian).
  const local = new DataView(new ArrayBuffer(30));
  local.setUint32(0,0x04034b50,true);
  local.setUint16(4,20,true);
  local.setUint16(6,0x800,true); // ім’я в UTF-8
  local.setUint16(8,method,true);
  const now = new Date();
  local.setUint16(10,(now.getHours()<<11) | (now.getMinutes()<<5) | (now.getSeconds()>>1),true);
  local.setUint16(12,((now.getFullYear()-1980)<<9) | ((now.getMonth()+1)<<5) | now.getDate(),true);
  local.setUint32(14,~crc,true);
  local.setUint32(18,payload.size,true);
  local.setUint32(22,source.length,true);
  local.setUint16(26,filename.length,true);
  const central = new DataView(new ArrayBuffer(46));
  central.setUint32(0,0x02014b50,true);
  central.setUint16(4,20,true);
  new Uint8Array(central.buffer).set(new Uint8Array(local.buffer,4),6);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,1,true);
  end.setUint16(10,1,true);
  end.setUint32(12,central.byteLength+filename.length,true);
  end.setUint32(16,local.byteLength+filename.length+payload.size,true);
  const blob = new Blob([local,filename,payload,central,filename,end],{type:'application/zip'});
  return { blob, name:deck.name.replace(/\.html$/,'.zip'), slides:deck.slides };
}
