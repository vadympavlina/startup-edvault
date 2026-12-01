// Симулятор стартапу · презентація «Мій шлях»: один самодостатній HTML-файл (слайди 1920×1080, стиль «Журнал»).
// deckData збирає все, що учень зробив від першого етапу до кінця симуляції; deckHtml перетворює це на сторінку з
// анімаціями, навігацією (стрілки, пробіл, F, O), оглядом слайдів і друком у PDF. Увесь текст учня проходить через esc.
import { STAGES } from './stages.js';
import { exOf, exDone, exStars } from './ex-core.js';
import { logoSvg } from './logo.js';
import { finaleData, finaleHead } from './finale.js';
import { plural } from './sim.js';
import { esc } from './ui.js';

const SKIP = /^(img|imgS|imgO|tab|id|seed|c1|c2|fg|mono|font|layout|shape|sym|style|bg|ed|ang|scale|upper|track|useImg|imgFit|useMono|t|n|sel|open)$/;
// що учень написав у вправі: до двох найзмістовніших рядків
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

export function deckData(S) {
  const s = S.s, sim = !!s.flags.simStarted && s.history.length > 0;
  const stages = STAGES.map((st, i) => {
    const ex = exOf(i).map(e => ({ id: e.id, t: e.t, done: exDone(S, e.id), stars: exStars(S, e.id), week: s.ex?.done?.[e.id]?.w ?? null, said: exDone(S, e.id) ? said(S, e) : [] }));
    const quotes = ex.flatMap(e => e.said.slice(0, 1).map(q => ({ from: e.t, q }))).slice(0, 2);
    return { i, t: st.t, long: st.long, topics: st.topics || [], ex, done: ex.filter(e => e.done).length, mast: ex.filter(e => e.stars >= 3).length, total: ex.length, quotes, stars: ex.reduce((a, e) => a + e.stars, 0) };
  });
  const logoD = s.ex?.d?.logo, mk = s.company.mk ? { ...s.company.mk, sym: s.company.sym } : null;
  const usp = stages.flatMap(st => st.ex).find(e => e.id === 'usp')?.said[0] || '', naming = stages.flatMap(st => st.ex).find(e => e.id === 'naming')?.said[0] || '';
  return { company: s.company.name, founder: s.founder.name, group: s.founder.group || '', idea: S.I.t, date: new Date().toLocaleDateString('uk-UA', { dateStyle: 'long' }),
    color: s.company.color || '#4f46e5', mark: mk ? logoSvg(mk, { layout: 'mark', uid: 'deck' }) : '', initial: (s.company.name || 'С').trim().slice(0, 1).toUpperCase(), tag: logoD?.tag || '', c1: mk?.c1 || s.company.color || '#4f46e5', c2: mk?.c2 || '', usp, naming,
    stages, exDone: stages.reduce((a, x) => a + x.done, 0), exAll: stages.reduce((a, x) => a + x.total, 0), starsSum: stages.reduce((a, x) => a + x.stars, 0),
    fmt: s.flags.format || '', sim: sim ? finaleData(S) : null, ended: s.over?.kind || '' };
}

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}html,body{height:100%;background:#e8e5dd;overflow:hidden;font-family:'Golos Text',system-ui,sans-serif;color:#0f0f10;-webkit-font-smoothing:antialiased}
.stage{position:fixed;left:50%;top:50%;width:1920px;height:1080px;transform-origin:center;background:#fbfaf6 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='260'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .055 0'/%3E%3C/filter%3E%3Crect width='260' height='260' filter='url(%23n)'/%3E%3C/svg%3E");overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.25)}
.slide{position:absolute;inset:0;padding:96px 120px 120px;visibility:hidden;opacity:0;transition:opacity .55s ease,transform .65s cubic-bezier(.2,.7,.2,1),visibility 0s .65s}
.slide.on{visibility:visible;opacity:1;transform:none!important;transition:opacity .55s ease,transform .65s cubic-bezier(.2,.7,.2,1)}
.slide.before{transform:translateX(-90px)}.slide.after{transform:translateX(90px)}
h1,h2,h3,.n,.big{font-family:Rubik,'Golos Text',system-ui,sans-serif}
.k{font:800 22px Rubik,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#6b6b70}
.rule{height:8px;background:#0f0f10;transform-origin:left;transform:scaleX(0)}.on .rule{animation:draw .9s .1s cubic-bezier(.2,.7,.2,1) forwards}
.r{opacity:0;transform:translateY(34px)}.on .r{animation:up .8s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(var(--d,0)*110ms + .2s)}
.mk{background:linear-gradient(#ffe14d,#ffe14d) no-repeat 0 86%/0% 52%;padding:0 .12em;-webkit-box-decoration-break:clone;box-decoration-break:clone}.on .mk{animation:sweep .9s .55s cubic-bezier(.2,.7,.2,1) forwards}
.draw{stroke-dasharray:1;stroke-dashoffset:1}.on .draw{animation:dash 1.8s .4s cubic-bezier(.3,.6,.2,1) forwards}
.pop{opacity:0;transform:scale(.4)}.on .pop{animation:pop .5s cubic-bezier(.3,1.6,.5,1) forwards;animation-delay:calc(var(--d,0)*90ms + .5s)}
@keyframes up{to{opacity:1;transform:none}}@keyframes sweep{to{background-size:100% 52%}}@keyframes draw{to{transform:scaleX(1)}}@keyframes dash{to{stroke-dashoffset:0}}@keyframes pop{to{opacity:1;transform:none}}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:44px}
.big{font-weight:900;letter-spacing:-.035em;line-height:.9}
.cover{display:flex;flex-direction:column;justify-content:space-between;height:100%}
.cover h1{font-size:230px;font-weight:900;letter-spacing:-.045em;line-height:.88}
.cover .sub{font-size:44px;color:#3b3b40;font-weight:500;margin-top:30px;max-width:1200px}
.cover .who{display:flex;gap:60px;font-size:30px;font-weight:700}.cover .who span{color:#6b6b70;font-weight:500}
.mark{width:170px;height:170px;flex:none;filter:drop-shadow(0 12px 24px rgba(0,0,0,.18))}.mark svg{width:100%;height:100%;display:block}.mark.fb{border-radius:28%;display:flex;align-items:center;justify-content:center;color:#fff;font:900 100px/1 Rubik,sans-serif}.brand .mark.fb{font-size:250px}
.stg{display:grid;grid-template-columns:560px 1fr;gap:80px;height:100%}
.num{font:900 520px/0.76 Rubik,sans-serif;letter-spacing:-.06em;color:#0f0f10}.num.o{color:transparent;-webkit-text-stroke:5px #0f0f10}
.stg h2{font-size:92px;font-weight:900;letter-spacing:-.03em;line-height:.98;margin-top:10px}.stg .lg{font-size:32px;line-height:1.4;color:#3b3b40;margin-top:28px;max-width:520px}
.exs{display:grid;grid-template-columns:1fr 1fr;gap:6px 36px;margin-top:6px}.ex{display:flex;align-items:center;gap:14px;font-size:26px;font-weight:600;padding:9px 0;border-bottom:2px solid #e3e0d7}
.ex i{flex:none;width:34px;height:34px;border-radius:50%;background:#0f0f10;color:#ffe14d;font:900 20px/34px Rubik;text-align:center;font-style:normal}.ex.no{color:#a5a29a;font-weight:500}.ex.no i{background:#e3e0d7;color:#fbfaf6}
.ex b{margin-left:auto;font:800 18px Rubik;background:#ffe14d;border-radius:20px;padding:4px 14px;white-space:nowrap}
.qs{margin-top:26px;display:grid;gap:16px}.q{font-size:31px;line-height:1.3;font-weight:600;border-left:10px solid #ffe14d;padding-left:28px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.q small{display:block;font:700 18px Rubik;letter-spacing:.14em;text-transform:uppercase;color:#8a8a8f;margin-top:8px}
.chips{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}.chip{font:700 22px Rubik;border:3px solid #0f0f10;border-radius:40px;padding:8px 22px}
.road{display:grid;grid-template-columns:repeat(5,1fr);gap:22px 26px;margin-top:20px}.rs{border-top:8px solid #0f0f10;padding-top:14px}.rs.no{border-color:#d8d5cc;color:#a5a29a}
.rs b{font:900 64px/1 Rubik}.rs div{font-size:25px;font-weight:700;margin-top:6px;line-height:1.2}.rs small{display:block;font-size:20px;color:#6b6b70;margin-top:6px}
.stats{display:flex;gap:70px;margin-top:40px}.st b{display:block;font:900 150px/0.95 Rubik;letter-spacing:-.04em}.st>span{font-size:28px;color:#3b3b40;font-weight:600}.st b span{font:inherit;color:inherit}.st b{white-space:nowrap}.st b span.u{font-size:46px;letter-spacing:0}
.brand{display:grid;grid-template-columns:520px 1fr;gap:90px;align-items:center;height:100%}.brand .mark{width:420px;height:420px}.sw{display:flex;gap:16px;margin-top:34px}.sw i{width:110px;height:110px;border-radius:24px;box-shadow:inset 0 0 0 3px rgba(0,0,0,.1)}
.brand h2{font-size:150px;font-weight:900;letter-spacing:-.04em;line-height:.9}.brand p{font-size:38px;line-height:1.35;margin-top:34px;max-width:880px;font-weight:500}
.chart{width:100%;height:340px;overflow:visible}.lg2{display:flex;gap:30px;font:700 22px Rubik;margin-top:10px}.lg2 i{display:inline-block;width:26px;height:8px;margin-right:10px;vertical-align:middle;border-radius:4px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:80px}
.tl{border-left:8px solid #0f0f10;padding:2px 0 2px 28px;margin-bottom:22px;font-size:34px;font-weight:700;line-height:1.25}.tl small{display:block;font:700 20px Rubik;letter-spacing:.14em;text-transform:uppercase;color:#8a8a8f;margin-bottom:4px}.tl span{display:block;font-size:24px;font-weight:500;color:#55555a;margin-top:4px}
.dc{margin-bottom:22px}.dc b{font-size:32px;font-weight:800;display:block}.dc span{font-size:26px;color:#3b3b40}.dc small{display:block;font-size:22px;color:#8a8a8f;margin-top:2px}
.ach{display:flex;flex-wrap:wrap;gap:16px;margin-top:28px}.ach span{font:800 28px Rubik;border:3px solid #0f0f10;border-radius:50px;padding:12px 28px}.ach span.no{border-color:#d8d5cc;color:#b3b0a7;font-weight:600}.ach span.on{background:#ffe14d}
.grade{width:460px;height:460px;border-radius:50%;background:#0f0f10;color:#fbfaf6;display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none}.grade b{font:900 290px/0.85 Rubik}.grade span{font:700 36px Rubik;color:#ffe14d;margin-top:6px}
.bars div{margin:0 0 18px}.bars b{display:flex;justify-content:space-between;font:800 28px Rubik}.bars u{display:block;height:16px;background:#e3e0d7;border-radius:8px;margin-top:8px;overflow:hidden;text-decoration:none}.bars u i{display:block;height:100%;background:#0f0f10;border-radius:8px;transform-origin:left;transform:scaleX(0)}.on .bars u i{animation:draw 1.1s .6s cubic-bezier(.2,.7,.2,1) forwards}
.adv{margin-top:40px;font-size:40px;line-height:1.35;font-weight:600}.adv li{margin-bottom:26px;list-style:none;padding-left:52px;position:relative}.adv li:before{content:'';position:absolute;left:0;top:16px;width:26px;height:26px;background:#ffe14d;border-radius:50%}
.thx h1{font-size:300px;font-weight:900;letter-spacing:-.05em;line-height:.85}
.ruler{position:absolute;left:120px;right:120px;bottom:44px;height:6px;background:#e3e0d7;border-radius:3px}.ruler i{position:absolute;left:0;top:0;bottom:0;background:#0f0f10;border-radius:3px;transition:width .6s cubic-bezier(.2,.7,.2,1)}
.foot{position:absolute;left:120px;right:120px;bottom:62px;display:flex;justify-content:space-between;font:700 20px Rubik;letter-spacing:.06em;color:#9a978e}
.ui{position:fixed;right:18px;bottom:14px;display:flex;gap:8px;z-index:5;font:600 13px 'Golos Text',sans-serif;transition:opacity .4s}.ui.idle{opacity:0}.ui.idle:focus-within{opacity:1}.ui button{border:2px solid #0f0f10;background:#fbfaf6;border-radius:10px;padding:6px 12px;cursor:pointer;font:inherit;color:#0f0f10}.ui button:hover{background:#ffe14d}
.ov{position:fixed;inset:0;background:rgba(15,15,16,.9);z-index:9;display:none;overflow:auto;padding:40px}.ov.show{display:block}.ov ol{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;max-width:1500px;margin:0 auto}
.ov li button{width:100%;text-align:left;border:0;border-radius:12px;padding:16px 18px;background:#fbfaf6;cursor:pointer;font:700 17px 'Golos Text',sans-serif;color:#0f0f10;min-height:86px}.ov li button small{display:block;font:600 12px Rubik;letter-spacing:.14em;color:#8a8a8f;margin-bottom:6px}.ov li button:hover,.ov li.cur button{background:#ffe14d}

.stamp{position:absolute;right:150px;top:584px;width:196px;height:196px;box-sizing:border-box;border-radius:50%;background:#ffe14d;border:6px solid #0f0f10;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(-9deg);box-shadow:8px 8px 0 #0f0f10;border-width:5px}
.stamp b{font:900 78px/0.85 Rubik,sans-serif;letter-spacing:-.04em}.stamp span{font:800 16px Rubik,sans-serif;letter-spacing:.12em;text-transform:uppercase;margin-top:8px}
.strip{display:grid;grid-template-columns:repeat(10,1fr);gap:12px}.strip i{height:56px;border:4px solid #0f0f10;border-radius:14px;font:900 24px/48px Rubik,sans-serif;text-align:center;font-style:normal}.strip i.d{background:#0f0f10;color:#ffe14d}.strip i.n{border-color:#d8d5cc;color:#b3b0a7}
.seg{display:flex;gap:10px;align-items:center;margin:26px 0 6px}.seg i{width:56px;height:20px;border-radius:10px;border:4px solid #0f0f10}.seg i.d{background:#0f0f10}.seg span{font:800 22px Rubik,sans-serif;margin-left:12px;color:#55555a}
.dots{display:flex;gap:10px;margin-top:70px}.dots i{width:38px;height:38px;border-radius:10px;border:4px solid #d8d5cc;font:800 16px/30px Rubik,sans-serif;text-align:center;color:#b3b0a7;font-style:normal}.dots i.d{background:#0f0f10;border-color:#0f0f10;color:#ffe14d}.dots i.c{background:#ffe14d;border-color:#0f0f10;color:#0f0f10;transform:scale(1.18)}
.stats{border-top:6px solid #0f0f10;padding-top:34px;gap:0!important}.st{flex:1;padding-right:20px}.st+.st{border-left:3px solid #0f0f10;padding-left:36px}
.sw small{display:block;font:700 18px Rubik,sans-serif;color:#6b6b70;margin-top:10px;letter-spacing:.06em}.sw div{display:flex;flex-direction:column}
.area{opacity:0}.on .area{animation:fadein 1.2s 1.3s forwards}@keyframes fadein{to{opacity:1}}
.lg2 b{font-weight:800}
@media (prefers-reduced-motion:reduce){.slide,.slide.on{transition:none}.r,.rule,.mk,.draw,.pop,.bars u i,.area{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important;background-size:100% 52%!important}}
@media print{@page{size:1920px 1080px;margin:0}html,body{overflow:visible;background:#fff;height:auto}.stage{position:static;transform:none!important;width:1920px;height:auto;box-shadow:none;overflow:visible}.slide{position:relative;visibility:visible!important;opacity:1!important;transform:none!important;width:1920px;height:1080px;break-after:page;page-break-after:always}.r,.rule,.mk,.draw,.pop,.bars u i,.area{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important;background-size:100% 52%!important}.ui,.ov{display:none!important}.stage{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;
const JS = `(function(){var st=document.querySelector('.stage'),sl=[].slice.call(document.querySelectorAll('.slide')),cur=0,ov=document.querySelector('.ov'),bar=document.getElementById('bar');
function fit(){var k=Math.min(innerWidth/1920,innerHeight/1080);st.style.transform='translate(-50%,-50%) scale('+k+')'}
function count(el){el.querySelectorAll('[data-count]').forEach(function(n){var to=+n.getAttribute('data-count'),suf=n.getAttribute('data-suf')||'',t0=performance.now();if(matchMedia('(prefers-reduced-motion:reduce)').matches){return}(function f(t){var p=Math.min(1,(t-t0)/1300),e=1-Math.pow(1-p,3);n.textContent=Math.round(to*e).toLocaleString('uk-UA')+suf;if(p<1)requestAnimationFrame(f)})(t0)})}
function go(i,quiet){i=Math.max(0,Math.min(sl.length-1,i));sl.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('before',k<i);s.classList.toggle('after',k>i)});cur=i;bar.style.width=(sl.length>1?i/(sl.length-1)*100:100)+'%';if(!quiet)history.replaceState(null,'','#'+(i+1));count(sl[i]);ovbuild()}
function ovbuild(){var l=ov.querySelector('ol');l.innerHTML='';sl.forEach(function(s,k){var li=document.createElement('li');if(k===cur)li.className='cur';var b=document.createElement('button');var sm=document.createElement('small');sm.textContent=(k+1)+' / '+sl.length;b.appendChild(sm);b.appendChild(document.createTextNode(s.getAttribute('data-title')||''));b.onclick=function(){ov.classList.remove('show');go(k)};li.appendChild(b);l.appendChild(li)})}
function fs(){if(document.fullscreenElement){document.exitFullscreen()}else{document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()}}
addEventListener('resize',fit);fit();
addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '||e.key==='Enter'){e.preventDefault();go(cur+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'||e.key==='Backspace'){e.preventDefault();go(cur-1)}else if(e.key==='Home'){go(0)}else if(e.key==='End'){go(sl.length-1)}else if(e.key==='f'||e.key==='F'||e.key==='а'||e.key==='А'){fs()}else if(e.key==='o'||e.key==='O'||e.key==='щ'||e.key==='Щ'){ov.classList.toggle('show')}else if(e.key==='Escape'){ov.classList.remove('show')}});
var ui=document.querySelector('.ui'),tm=0;function wake(){ui.classList.remove('idle');clearTimeout(tm);tm=setTimeout(function(){ui.classList.add('idle')},3200)}addEventListener('mousemove',wake);addEventListener('keydown',wake);addEventListener('touchstart',wake,{passive:true});wake();var x0=null;addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>50)go(cur+(dx<0?1:-1));x0=null});
st.addEventListener('click',function(e){if(e.clientX>innerWidth/2)go(cur+1);else go(cur-1)});
document.getElementById('b-prev').onclick=function(){go(cur-1)};document.getElementById('b-next').onclick=function(){go(cur+1)};document.getElementById('b-ov').onclick=function(){ov.classList.toggle('show')};document.getElementById('b-fs').onclick=fs;document.getElementById('b-pr').onclick=function(){print()};
ov.addEventListener('click',function(e){if(e.target===ov)ov.classList.remove('show')});
var h=parseInt(location.hash.slice(1),10);go(h>0?h-1:0,true)})();`;

const line = (series, w, h, color, extra = '') => {
  if (series.length < 2) return '';
  const xs = series.map(p => p.w), vs = series.map(p => p.v), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs);
  const X = v => (v - x0) / Math.max(1, x1 - x0) * w, Y = v => h - 10 - (v - lo) / (hi - lo) * (h - 20);
  return `<polyline class="draw" pathLength="1" fill="none" stroke="${color}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" ${extra} points="${series.map(p => `${X(p.w).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>`;
};
const area = (series, w, h) => {
  if (series.length < 2) return '';
  const xs = series.map(p => p.w), vs = series.map(p => p.v), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(0, ...vs), hi = Math.max(1, ...vs);
  const X = v => (v - x0) / Math.max(1, x1 - x0) * w, Y = v => h - 10 - (v - lo) / (hi - lo) * (h - 20);
  return `<path class="area" d="M0,${h} ${series.map(p => `L${X(p.w).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')} L${w},${h} Z" fill="rgba(255,225,77,.45)"/>`;
};
const short = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' млн' : a >= 1e3 ? Math.round(a / 1e3) + ' тис.' : Math.round(a)); };
const nn = (n, suf = '') => `<span data-count="${Math.round(n)}" data-suf="${esc(suf)}">${Math.round(n).toLocaleString('uk-UA')}${esc(suf)}</span>`;
const pad = n => String(n).padStart(2, '0');

export function deckSlides(d) {
  const sl = [], add = (title, html, cls = '') => sl.push({ title, html, cls });
  const hdr = (k, right = '') => `<div class="top"><span class="k r" style="--d:0">${esc(k)}</span><span class="k r" style="--d:0">${esc(right)}</span></div>`;
  // 1. титул
  add('Титул', `<div class="cover"><div class="top"><span class="k r">Симулятор стартапу · Edvault</span><span class="k r">${esc(d.date)}</span></div>
    <div><div class="rule" style="margin-bottom:40px"></div><div style="display:flex;gap:50px;align-items:center">${d.mark ? `<div class="mark r" style="--d:1">${d.mark}</div>` : `<div class="mark fb r" style="--d:1;background:${esc(d.c1)}">${esc(d.initial)}</div>`}<h1 class="r" style="--d:1"><span class="mk">${esc(d.company)}</span></h1></div><p class="sub r" style="--d:3">${esc(d.idea)}</p></div>
    <div><div class="strip" aria-hidden="true">${d.stages.map((st, i) => `<i class="pop ${st.done ? 'd' : 'n'}" style="--d:${4 + i * .5}">${pad(i + 1)}</div>`.replace('</div>', '</i>')).join('')}</div><div class="who r" style="--d:9;margin-top:36px"><div>${esc(d.founder)}${d.group ? `<br><span>${esc(d.group)}</span>` : ''}</div><div><span>Мій шлях</span><br>від ідеї до компанії</div></div></div>
    <div class="stamp pop" style="--d:3"><b>${d.stages.filter(x => x.done).length}</b><span>з 10 етапів</span><span style="font-size:14px;margin-top:2px">пройдено</span></div></div>`, 'cover');
  // 2. дорожня карта
  const stagesDone = d.stages.filter(s => s.done > 0).length;
  add('Мій шлях: десять етапів', `${hdr('Мій шлях', `${d.exDone} з ${d.exAll} вправ`)}<h2 class="big r" style="font-size:150px;--d:1">Десять етапів.<br><span class="mk">${stagesDone} пройдено.</span></h2>
    <div class="road">${d.stages.map((s, i) => `<div class="rs r ${s.done ? '' : 'no'}" style="--d:${2 + i * .5}"><b>${pad(i + 1)}</b><div>${esc(s.t)}</div><small>${s.done} із ${s.total} вправ</small></div>`).join('')}</div>`);
  // 3..12. етапи (+ бренд після третього)
  d.stages.forEach((s, i) => {
    const started = s.done > 0;
    const exs = s.ex.map((e, k) => `<div class="ex r ${e.done ? '' : 'no'}" style="--d:${3 + k * .4}"><i>${e.done ? '✓' : ''}</i><span>${esc(e.t)}</span>${e.stars >= 3 ? '<b>Майстерно</b>' : ''}</div>`).join('');
    const q = s.quotes.length ? `<div class="qs">${s.quotes.map((x, k) => `<div class="q r" style="--d:${7 + k}">${esc(x.q)}<small>${esc(x.from)}</small></div>`).join('')}</div>` : '';
    add(`Етап ${i + 1}: ${s.t}`, `${hdr('Етап ' + (i + 1) + ' з 10', started ? `${s.done} із ${s.total} вправ${s.mast ? ` · майстерно: ${s.mast}` : ''}` : 'ще не проходили')}<div class="stg"><div><div class="num ${started ? '' : 'o'} r" style="--d:0">${pad(i + 1)}</div><div class="dots r" style="--d:3" aria-hidden="true">${d.stages.map((x, k) => `<i class="${k === i ? 'c' : x.done ? 'd' : ''}">${k + 1}</i>`).join('')}</div></div>
      <div><h2 class="r" style="--d:1"><span class="mk">${esc(s.t)}</span></h2><p class="lg r" style="--d:2">${esc(s.long)}</p><div class="seg r" style="--d:2.5" aria-hidden="true">${s.ex.map(e => `<i class="${e.done ? 'd' : ''}"></i>`).join('')}<span>${s.done} / ${s.total}</span></div><div class="exs">${exs}</div>${q || (s.topics.length ? `<div class="chips">${s.topics.map((t, k) => `<span class="chip r" style="--d:${7 + k * .3}">${esc(t)}</span>`).join('')}</div>` : '')}</div></div>`);
    if (i === 2 && (d.mark || d.usp || d.naming)) add('Наш бренд', `${hdr('Наш бренд', d.company)}<div class="brand"><div>${d.mark ? `<div class="mark pop" style="--d:0">${d.mark}</div>` : `<div class="mark fb pop" style="--d:0;background:${esc(d.c1)}">${esc(d.initial)}</div>`}<div class="sw"><div class="pop" style="--d:2"><i style="background:${esc(d.c1)}"></i><small>${esc(d.c1)}</small></div>${d.c2 ? `<div class="pop" style="--d:3"><i style="background:${esc(d.c2)}"></i><small>${esc(d.c2)}</small></div>` : ''}</div></div>
      <div><h2 class="r" style="--d:1"><span class="mk">${esc(d.company)}</span></h2>${d.tag ? `<p class="r" style="--d:2;font-weight:700">${esc(d.tag)}</p>` : ''}${d.usp ? `<p class="r" style="--d:3">${esc(d.usp)}</p>` : ''}${d.naming ? `<p class="r" style="--d:4;font-size:30px;color:#55555a">${esc(d.naming)}</p>` : ''}</div></div>`);
  });
  // симуляція
  const f = d.sim;
  if (f) {
    const [headT, headX] = finaleHead(f);
    add('Симуляція стартувала', `${hdr('Симуляція', f.fmt === 'physical' ? 'Фізичний бізнес' : 'Онлайн-бізнес')}<h2 class="big r" style="font-size:190px;--d:1">Час<br><span class="mk">пішов.</span></h2><p class="lg r" style="--d:3;font-size:42px;line-height:1.35;max-width:1100px;margin-top:40px;font-weight:500">${esc(d.fmt === 'physical' ? 'Магазин, склад і доставка: ' : 'Застосунок, розробка й маркетинг: ')}${esc(d.company)} живе тиждень за тижнем, а ви ухвалюєте рішення.</p>`);
    add('Гра в цифрах', `${hdr('Симуляція', `${f.weeks} ${plural(f.weeks, 'тиждень', 'тижні', 'тижнів')}`)}<div class="stats">
      <div class="st r" style="--d:1"><b>${nn(f.weeks)}</b><span>тижнів гри</span></div>
      <div class="st r" style="--d:2"><b>${nn(f.paid)}</b><span>${f.hw ? 'постійних покупців' : 'платних клієнтів'}</span></div>
      <div class="st r" style="--d:3"><b>${f.kind === 'bankrupt' ? '—' : esc(short(f.val)).replace(/ (млн|тис\.)$/, '<span class="u"> $1</span>')}</b><span>${f.kind === 'bankrupt' ? 'компанія закрилась' : 'оцінка компанії, ₴'}</span></div>
      <div class="st r" style="--d:4"><b>${nn(f.team)}</b><span>людей у команді</span></div></div>
      <svg class="chart r" style="--d:5;margin-top:60px" viewBox="0 0 1680 340"><line x1="0" x2="1680" y1="330" y2="330" stroke="#0f0f10" stroke-width="4"/>${[85, 170, 255].map(y => `<line x1="0" x2="1680" y1="${y}" y2="${y}" stroke="#e3e0d7" stroke-width="2" stroke-dasharray="10 10"/>`).join('')}${area(f.charts.cash, 1680, 340)}${line(f.charts.cash, 1680, 340, '#0f0f10')}${line(f.charts.paid, 1680, 340, '#e0a800')}</svg>
      <div class="lg2 r" style="--d:6"><span><i style="background:#0f0f10"></i>Гроші на рахунку: <b>${esc(short(f.charts.cash[0]?.v ?? 0))} → ${esc(short(f.charts.cash.at(-1)?.v ?? 0))}</b></span><span><i style="background:#e0a800"></i>${f.hw ? 'Покупці' : 'Платні клієнти'}: <b>${f.charts.paid[0]?.v ?? 0} → ${f.charts.paid.at(-1)?.v ?? 0}</b></span><span style="font-weight:500;color:#8a8a8f">Кожна лінія у своєму масштабі: видно динаміку, а не порівняння</span></div>`);
    if (f.moments.length) add('Ключові моменти', `${hdr('Симуляція', 'Ключові моменти')}<h2 class="big r" style="font-size:110px;--d:1;margin-bottom:46px">Що <span class="mk">сталося.</span></h2><div class="two"><div>${f.moments.slice(0, 4).map((m, k) => `<div class="tl r" style="--d:${2 + k}"><small>Тиждень ${m.w}</small>${esc(m.t)}${m.d ? `<span>${esc(m.d)}</span>` : ''}</div>`).join('')}</div><div>${f.moments.slice(4, 8).map((m, k) => `<div class="tl r" style="--d:${2 + k}"><small>Тиждень ${m.w}</small>${esc(m.t)}${m.d ? `<span>${esc(m.d)}</span>` : ''}</div>`).join('')}</div></div>`);
    if (f.decisions.length) add('Мої рішення', `${hdr('Симуляція', 'Мої рішення')}<h2 class="big r" style="font-size:110px;--d:1;margin-bottom:46px">Рішення, які я <span class="mk">ухвалив(-ла).</span></h2><div class="two">${[f.decisions.slice(0, 3), f.decisions.slice(3, 6)].map((col, c) => `<div>${col.map((m, k) => `<div class="dc r" style="--d:${2 + c * 3 + k}"><b>${esc(m.t)}</b><span>Обрали: ${esc(m.c)}</span>${m.r ? `<small>${esc(m.r)}</small>` : ''}</div>`).join('')}</div>`).join('')}</div>`);
    add('Досягнення', `${hdr('Досягнення', `${f.ach} із ${f.achAll}`)}<h2 class="big r" style="font-size:130px;--d:1">${nn(f.ach)} з ${f.achAll}<br><span class="mk">досягнень.</span></h2><div class="ach">${f.achList.map((a, k) => `<span class="${a.got ? 'on' : 'no'} pop" style="--d:${k * .35}">${esc(a.t)}</span>`).join('')}</div>`);
    add('Підсумок', `${hdr('Підсумок', headT)}<div style="display:flex;gap:90px;align-items:center"><div class="grade pop" style="--d:0"><b>${esc(f.grade)}</b><span>${f.score} / 100</span></div><div style="flex:1"><h2 class="big r" style="font-size:96px;--d:2"><span class="mk">${esc(f.gradeText)}</span></h2><p class="r" style="--d:3;font-size:30px;line-height:1.4;margin:22px 0 28px;color:#3b3b40;font-weight:500">${esc(headX)}</p><div class="bars r" style="--d:4">${f.scores.map(x => `<div><b><span>${esc(x.k)}</span><span>${x.v}</span></b><u><i style="width:${x.v}%"></i></u></div>`).join('')}</div></div></div>`);
    add('Чого навчився(-лась)', `${hdr('Підсумок', 'Що далі')}<h2 class="big r" style="font-size:120px;--d:1">Що можна <span class="mk">інакше.</span></h2><ul class="adv">${f.advice.map((a, k) => `<li class="r" style="--d:${2 + k}">${esc(a)}</li>`).join('')}</ul>`);
  }
  // кінець
  add('Дякуємо', `<div class="thx" style="display:flex;flex-direction:column;justify-content:space-between;height:100%"><div class="top"><span class="k r">${esc(d.company)}</span><span class="k r">${esc(d.founder)}${d.group ? ' · ' + esc(d.group) : ''}</span></div><div><div class="rule" style="margin-bottom:46px"></div><h1 class="r" style="--d:1"><span class="mk">Дякую!</span></h1></div><span class="k r" style="--d:3">Edvault · Симулятор стартапу</span></div>`, 'thx');
  return sl;
}

export function deckHtml(d, fontCss = '') {
  const sl = deckSlides(d), total = sl.length;
  const body = sl.map((s, i) => `<section class="slide ${s.cls}" data-title="${esc(s.title)}" aria-label="${esc(s.title)}">${s.html}<div class="foot"><span>${esc(d.company)}</span><span>${i + 1} / ${total}</span></div></section>`).join('');
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.company)}: мій шлях</title><style>${fontCss}${CSS}</style></head><body>
<main class="stage" aria-live="polite">${body}<div class="ruler" aria-hidden="true"><i id="bar"></i></div></main>
<div class="ui" role="toolbar" aria-label="Керування презентацією"><button id="b-prev" type="button" aria-label="Назад">←</button><button id="b-next" type="button" aria-label="Далі">→</button><button id="b-ov" type="button">Огляд (O)</button><button id="b-fs" type="button">На весь екран (F)</button><button id="b-pr" type="button">Друк у PDF</button></div>
<div class="ov" role="dialog" aria-label="Огляд слайдів"><ol></ol></div><script>${JS}</script></body></html>`;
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
