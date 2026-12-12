// Симулятор стартапу · презентація «Мій шлях»: один самодостатній HTML-файл (слайди 1920×1080, стиль «Журнал»-колаж).
// Кольори презентації береться з брендингу учня (головний і другий колір логотипу) з автоматичним підбором читабельних
// відтінків. deckData збирає все, що учень зробив від першого етапу до кінця симуляції; deckHtml робить сторінку з
// анімаціями (поява, маркер, дорога, кільця, конфеті), навігацією (стрілки, пробіл, F, O) і оглядом слайдів.
// Увесь текст учня проходить через esc, кольори — лише перевірені #rrggbb.
import { STAGES } from './stages.js';
import { exOf, exDone, exStars } from './ex-core.js';
import { logoSvg } from './logo.js';
import { finaleData, finaleHead } from './finale.js';
import { plural, WEEKS } from './sim.js';
import { esc } from './ui.js';
import { themeOf } from './deck-theme.js';

/* ═════════ дані ═════════ */
const SKIP = /^(img|imgS|imgO|tab|id|seed|c1|c2|fg|mono|font|layout|shape|sym|style|bg|ed|ang|scale|upper|track|useImg|imgFit|useMono|t|n|sel|open)$/;
function said(S, e) {
  const d = S.s.ex?.d?.[e.id], out = [];
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 2 || out.length >= 2) return;
    for (const [k, v] of Array.isArray(o) ? o.entries() : Object.entries(o)) {
      if (out.length >= 2) return;
      if (typeof v === 'string') { const t = v.trim(); if (!SKIP.test(String(k)) && t.length >= 14 && t.length <= 170 && !/^(data:|#|https?:)/.test(t) && /\s/.test(t) && !out.includes(t)) out.push(t); }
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
const THEME = t => `:root{--c1:${t.c1};--c2:${t.c2};--ink:${t.ink};--paper:${t.paper};--mk:${t.mk};--acc:${t.acc};--acc-ink:${t.accInk};--n1:${t.n1};--n2:${t.n2};--hand:${t.hand};--grey:${t.grey};--line:${t.line}}`;
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}html,body{height:100%;background:#e8e5dd;overflow:hidden;font-family:'Golos Text',system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased}
.stage{position:fixed;left:50%;top:50%;width:1920px;height:1080px;transform-origin:center;background:var(--paper) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='260'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .055 0'/%3E%3C/filter%3E%3Crect width='260' height='260' filter='url(%23n)'/%3E%3C/svg%3E");overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.25)}
.slide{position:absolute;inset:0;padding:90px 120px 120px;visibility:hidden;opacity:0;transition:opacity .55s ease,transform .65s cubic-bezier(.2,.7,.2,1),visibility 0s .65s}
.slide.on{visibility:visible;opacity:1;transform:none!important;transition:opacity .55s ease,transform .65s cubic-bezier(.2,.7,.2,1)}
.slide.before{transform:translateX(-90px)}.slide.after{transform:translateX(90px)}
.ab{position:absolute}h1,h2,.big{font-family:Rubik,'Golos Text',system-ui,sans-serif}
.k{font:800 22px Rubik,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--grey)}
.hand{font-family:Caveat,cursive;font-weight:700}
.rule{height:8px;background:var(--ink);transform-origin:left;transform:scaleX(0)}.on .rule{animation:draw .9s .1s cubic-bezier(.2,.7,.2,1) forwards}
.r{opacity:0;transform:translateY(34px)}.on .r{animation:up .8s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(var(--d,0)*110ms + .2s)}
.mk{background:linear-gradient(var(--mk),var(--mk)) no-repeat 0 86%/0% 52%;padding:0 .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone}.on .mk{animation:sweep .9s .5s cubic-bezier(.2,.7,.2,1) forwards}
.draw{stroke-dasharray:1;stroke-dashoffset:1}.on .draw{animation:dash 1.8s .4s cubic-bezier(.3,.6,.2,1) forwards}
.pop{opacity:0;transform:scale(.4)}.on .pop{animation:pop .5s cubic-bezier(.3,1.6,.5,1) forwards;animation-delay:calc(var(--d,0)*90ms + .5s)}
.stick{opacity:0;transform:translateY(-40px) rotate(calc(var(--rot,0deg) + 14deg)) scale(1.18)}.on .stick{animation:stick .6s cubic-bezier(.3,1.4,.5,1) forwards;animation-delay:calc(var(--d,0)*130ms + .5s)}
.drop{opacity:0;transform:translateY(-120px) rotate(calc(var(--rot,0deg) - 10deg))}.on .drop{animation:drop .8s cubic-bezier(.3,1.3,.5,1) forwards;animation-delay:calc(var(--d,0)*130ms + .3s)}
.ringf{stroke-dashoffset:314}.on .ringf{animation:ringf 1.5s calc(var(--d,0)*140ms + .5s) cubic-bezier(.3,.6,.2,1) forwards}
.fadein{opacity:0}.on .fadein{animation:fadein 1.1s 1.2s forwards}
@keyframes up{to{opacity:1;transform:none}}@keyframes sweep{to{background-size:100% 52%}}@keyframes draw{to{transform:scaleX(1)}}@keyframes dash{to{stroke-dashoffset:0}}@keyframes pop{to{opacity:1;transform:none}}
@keyframes stick{to{opacity:1;transform:rotate(var(--rot,0deg))}}@keyframes drop{to{opacity:1;transform:rotate(var(--rot,0deg))}}@keyframes ringf{to{stroke-dashoffset:var(--to,0)}}@keyframes fadein{to{opacity:1}}
.top{position:absolute;left:120px;right:120px;top:90px;display:flex;justify-content:space-between;align-items:center}
.big{font-weight:900;letter-spacing:-.035em;line-height:.9}
.tape{position:absolute;width:150px;height:44px;background:color-mix(in srgb,var(--acc) 70%,#fff);opacity:.8;box-shadow:0 2px 6px rgba(0,0,0,.15)}
.pol{position:absolute;background:#fff;padding:22px 22px 70px;box-shadow:0 18px 40px rgba(0,0,0,.25)}
.note{position:absolute;padding:30px 34px;box-shadow:0 14px 30px rgba(0,0,0,.18);font:700 42px/1.15 Caveat,cursive;color:#222;overflow:hidden}
.note q{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden;quotes:none}.note small{display:block;font:700 20px Rubik,sans-serif;letter-spacing:.14em;color:#6b6b70;margin-top:14px;text-transform:uppercase}
.card{position:absolute;background:#fff;border:4px solid var(--ink);border-radius:22px;box-shadow:12px 12px 0 var(--ink)}
.badge{position:absolute;border-radius:50%;background:var(--acc);color:var(--acc-ink);border:6px solid var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;box-shadow:10px 10px 0 var(--ink)}
.badge b{font:900 100px/.85 Rubik,sans-serif;letter-spacing:-.04em}.badge span{font:800 20px Rubik,sans-serif;letter-spacing:.1em;text-transform:uppercase}
.mark{display:block}.mark svg{width:100%;height:100%;display:block}.fb{display:flex;align-items:center;justify-content:center;color:#fff;font:900 220px/1 Rubik,sans-serif;background:linear-gradient(135deg,var(--c1),var(--c2))}
.dots{position:absolute;display:flex;gap:10px}.dots i{width:38px;height:38px;border-radius:10px;border:4px solid var(--line);font:800 16px/30px Rubik,sans-serif;text-align:center;color:var(--grey);font-style:normal}.dots i.d{background:var(--ink);border-color:var(--ink);color:var(--mk)}.dots i.c{background:var(--acc);border-color:var(--ink);color:var(--acc-ink);transform:scale(1.18)}
.stats{display:flex;border-top:6px solid var(--ink);padding-top:34px}.st{flex:1;padding-right:20px}.st+.st{border-left:3px solid var(--ink);padding-left:36px}.st b{display:block;font:900 150px/.95 Rubik,sans-serif;letter-spacing:-.04em;white-space:nowrap}.st b span{font:inherit}.st b span.u{font-size:46px;letter-spacing:0}.st>span{font-size:28px;color:var(--grey);font-weight:700}
.chart{width:100%;height:340px;overflow:visible}.lg2{display:flex;gap:30px;font:700 22px Rubik,sans-serif;margin-top:10px;flex-wrap:wrap}.lg2 i{display:inline-block;width:26px;height:8px;margin-right:10px;vertical-align:middle;border-radius:4px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:80px}
.tl{border-left:8px solid var(--ink);padding:2px 0 2px 28px;margin-bottom:22px;font-size:34px;font-weight:700;line-height:1.25}.tl small{display:block;font:700 20px Rubik,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--grey);margin-bottom:4px}.tl span{display:block;font-size:24px;font-weight:500;color:var(--grey);margin-top:4px}
.dc{margin-bottom:22px}.dc b{font-size:32px;font-weight:800;display:block}.dc span{font-size:26px}.dc small{display:block;font-size:22px;color:var(--grey);margin-top:2px}
.ach{display:flex;flex-wrap:wrap;gap:16px;margin-top:28px}.ach span{font:800 28px Rubik,sans-serif;border:3px solid var(--ink);border-radius:50px;padding:12px 28px}.ach span.no{border-color:var(--line);color:var(--grey);font-weight:600}.ach span.on{background:var(--mk)}
.rings{position:absolute;left:120px;top:340px;display:flex;gap:56px}.rg{text-align:center;width:300px}.rg b{display:block;font:800 30px Rubik,sans-serif;margin-top:6px}.rg small{display:block;font-size:20px;color:var(--grey);margin-top:4px}
.adv{margin-top:40px;font-size:40px;line-height:1.35;font-weight:600}.adv li{margin-bottom:26px;list-style:none;padding-left:52px;position:relative}.adv li:before{content:'';position:absolute;left:0;top:16px;width:26px;height:26px;background:var(--acc);border-radius:50%;border:4px solid var(--ink)}
.foot{position:absolute;left:120px;right:120px;bottom:62px;display:flex;justify-content:space-between;font:700 20px Rubik,sans-serif;letter-spacing:.06em;color:var(--grey);opacity:.8}
.ruler{position:absolute;left:120px;right:120px;bottom:44px;height:6px;background:var(--line);border-radius:3px}.ruler i{position:absolute;left:0;top:0;bottom:0;background:var(--ink);border-radius:3px;transition:width .6s cubic-bezier(.2,.7,.2,1)}
.cf{position:absolute;top:-40px;width:18px;height:10px;opacity:0;z-index:4;animation:fall var(--t,4s) var(--w,0s) cubic-bezier(.3,.5,.6,1) forwards}
@keyframes fall{0%{opacity:1;transform:translateY(0) rotate(0)}100%{opacity:1;transform:translateY(1200px) translateX(var(--x,0)) rotate(var(--r,540deg))}}
.ui{position:fixed;right:18px;bottom:14px;display:flex;gap:8px;z-index:5;font:600 13px 'Golos Text',sans-serif;transition:opacity .4s}.ui.idle{opacity:0}.ui.idle:focus-within{opacity:1}.ui button{border:2px solid var(--ink);background:var(--paper);border-radius:10px;padding:6px 12px;cursor:pointer;font:inherit;color:var(--ink)}.ui button:hover{background:var(--mk)}
.ov{position:fixed;inset:0;background:rgba(15,15,16,.9);z-index:9;display:none;overflow:auto;padding:40px}.ov.show{display:block}.ov ol{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;max-width:1500px;margin:0 auto}
.ov li button{width:100%;text-align:left;border:0;border-radius:12px;padding:16px 18px;background:var(--paper);cursor:pointer;font:700 17px 'Golos Text',sans-serif;color:var(--ink);min-height:86px}.ov li button small{display:block;font:600 12px Rubik,sans-serif;letter-spacing:.14em;color:var(--grey);margin-bottom:6px}.ov li button:hover,.ov li.cur button{background:var(--mk)}
@media (prefers-reduced-motion:reduce){.slide,.slide.on{transition:none}.r,.rule,.mk,.draw,.pop,.stick,.drop,.ringf,.fadein{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important;background-size:100% 52%!important}.stick,.drop{transform:rotate(var(--rot,0deg))!important}.ringf{stroke-dashoffset:var(--to,0)!important}.cf{display:none}}
`;
const JS = `(function(){var st=document.querySelector('.stage'),sl=[].slice.call(document.querySelectorAll('.slide')),cur=0,ov=document.querySelector('.ov'),bar=document.getElementById('bar'),rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function fit(){var k=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform='translate(-50%,-50%) scale('+k+')'}
function count(el){if(rm)return;el.querySelectorAll('[data-count]').forEach(function(n){var to=+n.getAttribute('data-count'),suf=n.getAttribute('data-suf')||'',t0=performance.now();(function f(t){var p=Math.min(1,(t-t0)/1300),e=1-Math.pow(1-p,3);n.textContent=Math.round(to*e).toLocaleString('uk-UA')+suf;if(p<1)requestAnimationFrame(f)})(t0)})}
function confetti(el){if(rm||!el.hasAttribute('data-confetti'))return;var c=(el.getAttribute('data-confetti')||'').split(',');el.querySelectorAll('.cf').forEach(function(n){n.remove()});for(var i=0;i<90;i++){var p=document.createElement('i');p.className='cf';p.style.left=Math.round(Math.random()*1900)+'px';p.style.background=c[i%c.length];p.style.setProperty('--w',(Math.random()*1.6).toFixed(2)+'s');p.style.setProperty('--t',(3+Math.random()*2.5).toFixed(2)+'s');p.style.setProperty('--x',Math.round(Math.random()*240-120)+'px');p.style.setProperty('--r',Math.round(300+Math.random()*600)+'deg');p.style.borderRadius=Math.random()<.4?'50%':'2px';el.appendChild(p)}}
function go(i,quiet){i=Math.max(0,Math.min(sl.length-1,i));sl.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('before',k<i);s.classList.toggle('after',k>i)});cur=i;bar.style.width=(sl.length>1?i/(sl.length-1)*100:100)+'%';if(!quiet)history.replaceState(null,'','#'+(i+1));count(sl[i]);confetti(sl[i]);ovbuild()}
function ovbuild(){var l=ov.querySelector('ol');l.innerHTML='';sl.forEach(function(s,k){var li=document.createElement('li');if(k===cur)li.className='cur';var b=document.createElement('button');var sm=document.createElement('small');sm.textContent=(k+1)+' / '+sl.length;b.appendChild(sm);b.appendChild(document.createTextNode(s.getAttribute('data-title')||''));b.onclick=function(){ov.classList.remove('show');go(k)};li.appendChild(b);l.appendChild(li)})}
function fs(){if(document.fullscreenElement){document.exitFullscreen()}else{document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()}}
addEventListener('resize',fit);fit();
addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '||e.key==='Enter'){e.preventDefault();go(cur+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'||e.key==='Backspace'){e.preventDefault();go(cur-1)}else if(e.key==='Home'){go(0)}else if(e.key==='End'){go(sl.length-1)}else if(e.key==='f'||e.key==='F'||e.key==='а'||e.key==='А'){fs()}else if(e.key==='o'||e.key==='O'||e.key==='щ'||e.key==='Щ'){ov.classList.toggle('show')}else if(e.key==='Escape'){ov.classList.remove('show')}});
var ui=document.querySelector('.ui'),tm=0;function wake(){ui.classList.remove('idle');clearTimeout(tm);tm=setTimeout(function(){ui.classList.add('idle')},3200)}addEventListener('mousemove',wake);addEventListener('keydown',wake);addEventListener('touchstart',wake,{passive:true});wake();
var x0=null;addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>50)go(cur+(dx<0?1:-1));x0=null});
st.addEventListener('click',function(e){if(e.clientX>innerWidth/2)go(cur+1);else go(cur-1)});
document.getElementById('b-prev').onclick=function(){go(cur-1)};document.getElementById('b-next').onclick=function(){go(cur+1)};document.getElementById('b-ov').onclick=function(){ov.classList.toggle('show')};document.getElementById('b-fs').onclick=fs;
ov.addEventListener('click',function(e){if(e.target===ov)ov.classList.remove('show')});
var h=parseInt(location.hash.slice(1),10);go(h>0?h-1:0,true)})();`;

/* ═════════ слайди ═════════ */
const pad = n => String(n).padStart(2, '0');
const nn = (n, suf = '') => `<span data-count="${Math.round(n)}" data-suf="${esc(suf)}">${Math.round(n).toLocaleString('uk-UA')}${esc(suf)}</span>`;
const short = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' млн' : a >= 1e3 ? Math.round(a / 1e3) + ' тис.' : Math.round(a)); };
const rot = (i, a = 3) => `--rot:${(((i * 37) % 7) - 3) * a / 3}deg`;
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
const ring = (v, d, color) => `<svg width="280" height="280" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--line)" stroke-width="14"/>${v <= 0 ? '' : `<circle class="ringf" style="--d:${d};--to:${Math.round(314 * (1 - v / 100))}" cx="60" cy="60" r="50" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" stroke-dasharray="314" transform="rotate(-90 60 60)"/>`}<text x="60" y="72" text-anchor="middle" font-family="Rubik" font-weight="900" font-size="36" fill="var(--ink)">${v}</text></svg>`;

export function deckSlides(d) {
  const sl = [], add = (title, html, extra = '') => sl.push({ title, html, extra });
  const hdr = (k, right = '') => `<div class="top"><span class="k r">${esc(k)}</span><span class="k r">${esc(right)}</span></div>`;
  const f = d.sim, th = d.th, doneSt = d.stages.filter(s => s.done > 0).length;
  const nm = d.company, fs = Math.max(90, Math.min(250, Math.floor(1020 / (0.66 * Math.max(1, nm.length)))));

  // 1. титул-колаж
  add('Титул', `<div class="top"><span class="k r">Симулятор стартапу · Edvault</span><span class="k r">${esc(d.date)}</span></div>
    <div class="ab r" style="left:120px;top:250px;width:1060px;--d:1"><h1 class="big" style="font-size:${fs}px;line-height:.9"><span class="mk">${esc(nm)}</span></h1></div>
    <div class="ab hand r" style="left:128px;top:${Math.round(250 + fs * 1.05)}px;font-size:62px;color:var(--hand);--d:3;width:1000px">${esc(d.idea)} <span style="font-size:80px;vertical-align:-10px">↗</span></div>
    <div class="pol drop" style="right:130px;top:150px;width:500px;--rot:5deg;--d:1"><div class="tape" style="left:180px;top:-22px;transform:rotate(-4deg)"></div>${d.mark ? `<div class="mark" style="height:456px;width:456px">${d.mark}</div>` : `<div class="fb" style="height:456px;width:456px;font-size:250px;border-radius:6px">${esc(d.initial)}</div>`}<div class="hand" style="position:absolute;left:30px;bottom:14px;font-size:46px;color:#222">наш логотип</div></div>
    <div class="badge pop" style="right:330px;top:730px;width:230px;height:230px;transform:rotate(-10deg);--d:3"><b>${doneSt}</b><span>з 10 етапів</span><span>пройдено</span></div>
    <div class="note stick" style="right:100px;top:720px;width:270px;background:var(--n1);--rot:7deg;--d:4;font-size:38px">${f ? `${f.weeks} ${plural(f.weeks, 'тиждень', 'тижні', 'тижнів')} гри!` : 'Далі: симуляція!'}</div>
    <div class="ab r" style="left:120px;bottom:110px;font:800 32px Rubik,sans-serif;--d:5">${esc(d.founder)} <span style="color:var(--grey);font-weight:500">${d.group ? '· ' + esc(d.group) : ''}</span></div>`);

  // 2. карта шляху
  const pts = d.stages.map((s, i) => [150 + i * 180, [740, 520, 700, 480, 660, 440, 620, 400, 580, 380][i]]);
  const pathD = pts.map((p, i) => i ? `C${(pts[i - 1][0] + p[0]) / 2},${pts[i - 1][1]} ${(pts[i - 1][0] + p[0]) / 2},${p[1]} ${p[0]},${p[1]}` : `M${p[0]},${p[1]}`).join(' ');
  const here = Math.max(0, d.stages.reduce((a, s, i) => (s.done > 0 ? i : a), -1));
  add('Карта шляху', `${hdr('Мій шлях', `${d.exDone} з ${d.exAll} вправ`)}
    <h2 class="big r" style="position:absolute;left:120px;top:140px;font-size:120px;--d:1">Дорога <span class="mk">до компанії</span></h2>
    <svg class="ab" style="left:0;top:0" width="1920" height="1080" viewBox="0 0 1920 1080" aria-hidden="true"><path d="${pathD}" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round" stroke-dasharray="1 30"/><path class="draw" pathLength="1" d="${pathD}" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round"/></svg>
    ${pts.map((p, i) => `<div class="badge pop" style="left:${p[0] - 50}px;top:${p[1] - 50}px;width:100px;height:100px;font:900 40px Rubik,sans-serif;box-shadow:5px 5px 0 var(--ink);--d:${3 + i * .7};${d.stages[i].done ? '' : 'background:#fff;color:var(--grey)'}"><span style="font:900 40px Rubik,sans-serif;letter-spacing:0">${i + 1}</span></div>
    <div class="ab hand r" style="left:${p[0] - 100}px;top:${p[1] + (i % 2 ? -110 : 66)}px;width:200px;text-align:center;font-size:34px;line-height:1;color:${d.stages[i].done ? 'var(--ink)' : 'var(--grey)'};--d:${3 + i * .7}">${esc(d.stages[i].t)}</div>`).join('')}
    <div class="ab hand r" style="left:${Math.min(pts[here][0] - 110, 1620)}px;top:${pts[here][1] - 230}px;font-size:60px;color:var(--hand);transform:rotate(-6deg);--d:12">ми тут!</div>`);

  // 3–12. етапи (+ бренд після третього)
  d.stages.forEach((s, i) => {
    const started = s.done > 0, allDone = s.done === s.total && s.total > 0;
    const names = (s.mast ? s.ex.filter(e => e.stars >= 3) : s.ex.filter(e => e.done)).map(e => e.t);
    add(`Етап ${i + 1}: ${s.t}`, `${hdr('Етап ' + (i + 1) + ' з 10', started ? `${s.done} із ${s.total} вправ${s.mast ? ` · майстерно ${s.mast}` : ''}` : 'ще не проходили')}
      <div class="ab big r" style="left:110px;top:150px;font-size:440px;line-height:.78;letter-spacing:-.06em;${started ? '' : 'color:transparent;-webkit-text-stroke:5px var(--ink)'};--d:0">${pad(i + 1)}</div>
      <div class="dots r" style="left:122px;top:720px;--d:3" aria-hidden="true">${d.stages.map((x, k) => `<i class="${k === i ? 'c' : x.done ? 'd' : ''}">${k + 1}</i>`).join('')}</div>
      <h2 class="ab r" style="left:760px;top:165px;width:1040px;font-size:${s.t.length > 16 ? 84 : 100}px;font-weight:900;letter-spacing:-.03em;line-height:.98;--d:1"><span class="mk">${esc(s.t)}</span></h2>
      <div class="ab hand r" style="left:760px;top:${s.t.length > 16 ? 300 : 290}px;width:760px;font-size:44px;line-height:1.05;color:var(--hand);--d:2">${esc(s.long)}</div>
      ${allDone ? `<div class="ab hand r" style="right:120px;top:120px;font-size:54px;color:var(--hand);transform:rotate(5deg);--d:6">усе виконано! ✓</div>` : ''}
      ${s.quotes.map((q, k) => `<div class="note stick" style="left:${k ? 1340 : 770}px;top:${k ? 450 : 400}px;width:${k ? 470 : 520}px;background:var(${k ? '--n2' : '--n1'});--rot:${k ? 2.5 : -3}deg;--d:${4 + k}"><q>${esc(q.q)}</q><small>Ви написали · ${esc(q.from)}</small></div>`).join('')}
      ${s.quotes.length ? '' : `<div class="ab r" style="left:770px;top:420px;width:1040px;display:flex;flex-wrap:wrap;gap:14px;--d:4">${s.topics.map(t => `<span style="font:800 26px Rubik,sans-serif;border:3px solid var(--ink);border-radius:40px;padding:8px 22px;background:#fff">${esc(t)}</span>`).join('')}</div>`}
      <div class="card r" style="left:770px;top:770px;width:1040px;height:150px;padding:20px 40px;display:flex;gap:30px;align-items:center;font:800 28px Rubik,sans-serif;--d:6"><span style="white-space:nowrap">${s.mast ? '★ Майстерно' : '✓ Виконано'}</span><span style="color:var(--grey);font-weight:600;font-size:25px;line-height:1.3;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden">${names.length ? esc(names.join(' · ')) : 'ще попереду'}</span></div>`);
    if (i === 2) add('Наш бренд', `${hdr('Наш бренд', d.company)}
      <div class="pol drop" style="left:150px;top:180px;width:600px;--rot:-3deg;--d:0"><div class="tape" style="left:230px;top:-22px"></div>${d.mark ? `<div class="mark" style="height:556px;width:556px">${d.mark}</div>` : `<div class="fb" style="height:556px;width:556px;font-size:300px;border-radius:6px">${esc(d.initial)}</div>`}<div class="hand" style="position:absolute;left:34px;bottom:14px;font-size:50px;color:#222">наш знак</div></div>
      <div class="ab r" style="left:820px;top:190px;width:980px;--d:1"><h2 class="big" style="font-size:${nm.length > 12 ? 110 : 150}px"><span class="mk">${esc(nm)}</span></h2></div>
      ${d.tag ? `<div class="ab hand r" style="left:826px;top:${nm.length > 12 ? 360 : 400}px;font-size:56px;color:var(--hand);--d:2">${esc(d.tag)}</div>` : ''}
      <div class="ab r" style="left:826px;top:560px;display:flex;gap:30px;--d:3">${[th.c1, th.c2].map(c => `<div style="text-align:center"><i style="display:block;width:150px;height:150px;border-radius:30px;background:${c};box-shadow:inset 0 0 0 4px rgba(0,0,0,.12)"></i><small style="font:700 20px Rubik,sans-serif;letter-spacing:.06em;color:var(--grey);margin-top:10px;display:block">${c}</small></div>`).join('')}</div>
      ${d.usp ? `<div class="note stick" style="left:1230px;top:520px;width:570px;background:var(--n1);--rot:2.5deg;--d:4"><q>${esc(d.usp)}</q><small>Наша унікальна пропозиція</small></div>` : ''}`);
  });

  if (f) {
    const [headT, headX] = finaleHead(f);
    // міст: «Час пішов»
    add('Симуляція стартувала', `${hdr('Симуляція', d.fmt === 'physical' ? 'Фізичний бізнес' : 'Онлайн-бізнес')}<h2 class="big r" style="position:absolute;left:120px;top:210px;font-size:230px;--d:1">Час<br><span class="mk">пішов.</span></h2>
      <div class="note stick" style="left:1130px;top:300px;width:640px;background:var(--n1);--rot:3deg;--d:4;font-size:46px"><q>${esc(d.fmt === 'physical' ? 'Магазин, склад і доставка: ' : 'Застосунок, розробка й маркетинг: ')}${esc(nm)} живе тиждень за тижнем, а я ухвалюю рішення.</q></div>
      <div class="ab hand r" style="left:1180px;top:640px;font-size:64px;color:var(--hand);transform:rotate(-4deg);--d:6">${WEEKS} тижнів на все! →</div>`);
    // місто: справжній знімок
    if (d.city) add('Наше місто', `${hdr('Симуляція', `тиждень ${f.weeks}`)}
      <div class="pol drop" style="left:120px;top:160px;width:1160px;--rot:-1.5deg;--d:0"><div class="tape" style="left:480px;top:-22px"></div><img alt="Знімок міста компанії" src="${d.city}" style="display:block;width:1116px;height:690px;object-fit:cover;object-position:center 40%;border-radius:4px"><div class="hand" style="position:absolute;left:34px;bottom:12px;font-size:54px;color:#222">так виглядало моє місто</div></div>
      <div class="ab big r" style="left:1370px;top:180px;font-size:${f.kind === 'bankrupt' ? 120 : 170}px;--d:2">${f.kind === 'bankrupt' ? 'закрилась' : `${esc(short(f.val).replace(/ (млн|тис\.)$/, ''))}<span style="font-size:60px"> ${esc((short(f.val).match(/(млн|тис\.)$/) || [''])[0])}</span>`}</div>
      <div class="ab r" style="left:1374px;top:366px;font:700 32px 'Golos Text',sans-serif;color:var(--grey);--d:3">${f.kind === 'bankrupt' ? 'компанія' : 'оцінка компанії, ₴'}</div>
      <div class="card r" style="left:1370px;top:470px;width:430px;height:130px;padding:26px 30px;font:800 54px Rubik,sans-serif;--d:4">${nn(f.paid)} <span style="font:600 25px 'Golos Text',sans-serif;color:var(--grey)">${f.hw ? 'покупців' : 'платних клієнтів'}</span></div>
      <div class="card r" style="left:1370px;top:660px;width:430px;height:130px;padding:26px 30px;font:800 54px Rubik,sans-serif;--d:5">${nn(f.team)} <span style="font:600 25px 'Golos Text',sans-serif;color:var(--grey)">людей у команді</span></div>
      <div class="ab hand r" style="left:1380px;top:850px;width:430px;font-size:46px;line-height:1.05;color:var(--hand);transform:rotate(-4deg);--d:7">від 0 до цього за ${f.weeks} ${plural(f.weeks, 'тиждень', 'тижні', 'тижнів')}!</div>`);
    // цифри й графік
    add('Гра в цифрах', `${hdr('Симуляція', `${f.weeks} ${plural(f.weeks, 'тиждень', 'тижні', 'тижнів')}`)}<div class="stats" style="margin-top:80px">
      <div class="st r" style="--d:1"><b>${nn(f.weeks)}</b><span>тижнів гри</span></div><div class="st r" style="--d:2"><b>${nn(f.paid)}</b><span>${f.hw ? 'постійних покупців' : 'платних клієнтів'}</span></div>
      <div class="st r" style="--d:3"><b>${f.kind === 'bankrupt' ? '—' : esc(short(f.val)).replace(/ (млн|тис\.)$/, '<span class="u"> $1</span>')}</b><span>${f.kind === 'bankrupt' ? 'компанія закрилась' : 'оцінка компанії, ₴'}</span></div><div class="st r" style="--d:4"><b>${nn(f.team)}</b><span>людей у команді</span></div></div>
      <svg class="chart r" style="--d:5;margin-top:56px" viewBox="0 0 1680 340" aria-hidden="true"><line x1="0" x2="1680" y1="330" y2="330" stroke="var(--ink)" stroke-width="4"/>${[85, 170, 255].map(y => `<line x1="0" x2="1680" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="2" stroke-dasharray="10 10"/>`).join('')}${area(f.charts.cash, 1680, 340)}${line(f.charts.cash, 1680, 340, 'var(--ink)')}${line(f.charts.paid, 1680, 340, 'var(--acc)')}</svg>
      <div class="lg2 r" style="--d:6"><span><i style="background:var(--ink)"></i>Гроші: <b>${esc(short(f.charts.cash[0]?.v ?? 0))} → ${esc(short(f.charts.cash.at(-1)?.v ?? 0))}</b></span><span><i style="background:var(--acc)"></i>${f.hw ? 'Покупці' : 'Платні клієнти'}: <b>${f.charts.paid[0]?.v ?? 0} → ${f.charts.paid.at(-1)?.v ?? 0}</b></span><span style="font-weight:500;color:var(--grey)">Кожна лінія у своєму масштабі</span></div>`);
    if (f.moments.length) add('Ключові моменти', `${hdr('Симуляція', 'Ключові моменти')}<h2 class="big r" style="position:absolute;left:120px;top:150px;font-size:110px;--d:1">Що <span class="mk">сталося.</span></h2>
      ${f.moments.slice(0, 6).map((m, k) => `<div class="note stick" style="left:${120 + (k % 3) * 600}px;top:${400 + Math.floor(k / 3) * 280}px;width:540px;height:240px;background:var(${k % 2 ? '--n2' : '--n1'});${rot(k)};--d:${2 + k};padding:24px 30px"><small style="margin:0 0 6px">Тиждень ${m.w}</small><q style="-webkit-line-clamp:3;font-size:40px">${esc(m.t)}</q></div>`).join('')}`);
    if (f.decisions.length) add('Мої рішення', `${hdr('Симуляція', 'Мої рішення')}<h2 class="big r" style="position:absolute;left:120px;top:150px;font-size:105px;--d:1">Рішення, які я <span class="mk">ухвалив(-ла).</span></h2>
      <div class="ab two" style="left:120px;right:120px;top:380px">${[f.decisions.slice(0, 3), f.decisions.slice(3, 6)].map((col, c) => `<div>${col.map((m, k) => `<div class="dc r" style="--d:${2 + c * 3 + k}"><b>${esc(m.t)}</b><span>Обрали: ${esc(m.c)}</span>${m.r ? `<small>${esc(m.r)}</small>` : ''}</div>`).join('')}</div>`).join('')}</div>`);
    add('Досягнення', `${hdr('Досягнення', `${f.ach} із ${f.achAll}`)}<h2 class="big r" style="position:absolute;left:120px;top:150px;font-size:130px;--d:1">${nn(f.ach)} з ${f.achAll}<br><span class="mk">досягнень.</span></h2><div class="ach" style="position:absolute;left:120px;right:120px;top:520px">${f.achList.map((a, k) => `<span class="${a.got ? 'on' : 'no'} pop" style="--d:${k * .35}">${esc(a.t)}</span>`).join('')}</div>`);
    // підсумок у кільцях
    add('Підсумок', `${hdr('Підсумок', headT)}<h2 class="big r" style="position:absolute;left:120px;top:140px;font-size:110px;--d:1">Оцінка <span class="mk">${esc(f.grade)}</span> · ${f.score} з 100</h2>
      <div class="rings">${f.scores.map((x, k) => `<div class="rg r" style="--d:${2 + k * .5}">${ring(x.v, k, k % 2 ? 'var(--acc)' : 'var(--ink)')}<b>${esc(x.k)}</b></div>`).join('')}</div>
      <div class="note stick" style="left:120px;top:810px;width:1100px;background:var(--n1);--rot:-1.5deg;--d:7;font-size:40px;padding:24px 34px"><q style="-webkit-line-clamp:2">${esc(headX)}</q></div>
      <div class="badge pop" style="right:150px;top:760px;width:230px;height:230px;transform:rotate(-8deg);--d:8"><b style="font-size:110px">${esc(f.grade)}</b><span>${f.score} / 100</span></div>`);
    add('Що можна інакше', `${hdr('Підсумок', 'Що далі')}<h2 class="big r" style="position:absolute;left:120px;top:150px;font-size:120px;--d:1">Що можна <span class="mk">інакше.</span></h2><ul class="adv" style="position:absolute;left:120px;right:120px;top:330px">${f.advice.map((a, k) => `<li class="r" style="--d:${2 + k}">${esc(a)}</li>`).join('')}</ul>`);
  }
  // фінал з конфеті
  add('Дякуємо', `${hdr(nm, `${d.founder}${d.group ? ' · ' + d.group : ''}`)}
    <div class="ab r" style="left:120px;top:300px;--d:1"><h1 class="big" style="font-size:330px;line-height:.84"><span class="mk">Дякую!</span></h1></div>
    <div class="ab hand r" style="left:130px;top:700px;font-size:80px;color:var(--hand);--d:3">це був мій шлях від ідеї до компанії</div>
    ${f ? `<div class="badge pop" style="right:150px;top:560px;width:340px;height:340px;transform:rotate(-8deg);--d:4"><b style="font-size:190px">${esc(f.grade)}</b><span style="font-size:28px">${f.score} / 100</span></div>` : ''}
    <div class="ab r k" style="left:120px;bottom:100px;--d:5">Edvault · Симулятор стартапу</div>`, `data-confetti="${th.mk},${th.acc},${th.c1},${th.ink}"`);
  return sl;
}

export function deckHtml(d, fontCss = '') {
  const sl = deckSlides(d), total = sl.length;
  const body = sl.map((s, i) => `<section class="slide" ${s.extra} data-title="${esc(s.title)}" aria-label="${esc(s.title)}">${s.html}<div class="foot"><span>${esc(d.company)}</span><span>${i + 1} / ${total}</span></div></section>`).join('');
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.company)}: мій шлях</title><style>${fontCss}${THEME(d.th)}${CSS}</style></head><body>
<main class="stage" aria-live="polite">${body}<div class="ruler" aria-hidden="true"><i id="bar"></i></div></main>
<div class="ui" role="toolbar" aria-label="Керування презентацією"><button id="b-prev" type="button" aria-label="Назад">←</button><button id="b-next" type="button" aria-label="Далі">→</button><button id="b-ov" type="button">Огляд (O)</button><button id="b-fs" type="button">На весь екран (F)</button></div>
<div class="ov" role="dialog" aria-label="Огляд слайдів"><ol></ol></div><script>${JS}</script></body></html>`;
}

// шрифти вбудовуємо в файл, щоб презентація виглядала однаково без інтернету
async function fontCss() {
  const F = [['Rubik', '300 900', 'rubik-cyr', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'], ['Rubik', '300 900', 'rubik-lat', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'],
    ['Golos Text', '400 900', 'golos-cyr', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'], ['Golos Text', '400 900', 'golos-lat', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'],
    ['Caveat', '400 700', 'caveat-cyr', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'], ['Caveat', '400 700', 'caveat-lat', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215']];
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
