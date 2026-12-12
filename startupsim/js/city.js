// Симулятор стартапу · «Місто компанії»: ізометрична сцена на головній у режимі симуляції.
// Будівлі показують, що вже є в компанії (команда, продукт, реклама, сервери), клієнти приходять дорогами,
// день змінюється ранком і вечором. Це лише картинка: рушій гри не змінюється, дані беруться зі стану.
// Малює canvas; цикл анімації зупиняється сам, коли полотно зникає зі сторінки.
import { graphicsMode, frameBudget, surfaceSize } from './city-performance.js';
import { cityProgress } from './missions.js';
import { icon } from './icons.js';
import { esc } from './ui.js';
import { plural } from './sim.js';
import { activeCrises, cityMood } from './crises.js';
import { rivalSites, SHOP_SITES, MAP, BUILD, builds, buildInfo, buildCost, tileWhy, demandAt, isRoad } from './physical.js';

const W = 960, H = 600, N = 10, TW = 84, TH = 42, OX = 480, OY = 84, SLAB = 22;
const px = (i, j) => [OX + (i - j) * TW / 2, OY + (i + j) * TH / 2];
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const sh = (h, k) => `rgb(${hx(h).map(v => Math.max(0, Math.min(255, v * k)) | 0)})`;
const rnd = (a, b) => { let h = (Math.imul(a + 7, 73856093) ^ Math.imul(b + 13, 19349663)) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; return (h % 10000) / 10000; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const okHex = c => /^#[0-9a-f]{6}$/i.test(c || '');

// усе, що можна побачити: де стоїть, якого кольору і куди веде клік
const SPOT = {
  hq: { n: 'Штаб', d: 'Засновник і стратегія. Тут головна сторінка.', c: '#5b6b8f', at: [1, 3], go: 'dash' },
  app: { n: 'Застосунок', d: 'Ваш продукт: функції й запуск.', c: '#3d5afe', at: [4, 4], go: 'product' },
  dev: { n: 'Розробка', d: 'Розробники й дизайнери будують продукт.', c: '#6a5acd', at: [2, 6], go: 'team' },
  srv: { n: 'Сервери', d: 'Інфраструктура для великої кількості клієнтів.', c: '#2f8f83', at: [7, 3], go: 'product' },
  mkt: { n: 'Маркетинг', d: 'Реклама, блогери й продажі приводять клієнтів.', c: '#e8833a', at: [6, 7], go: 'marketing' },
  sup: { n: 'Підтримка', d: 'Люди, що відповідають клієнтам.', c: '#1f9d6a', at: [8, 7], go: 'team' },
  rival: { n: 'Конкурент', d: 'Хтось робить схоже й теж бореться за клієнтів.', c: '#8a3a3a', at: [1, 8], go: 'marketing' },
};
// фізичний формат: ті самі місця, інші будівлі й назви
const PH = {
  hq: { n: 'Офіс', d: 'Засновник і керування магазином.' }, app: { n: 'Магазин', d: 'Тут покупці купують ваш товар.', c: '#c0508f' },
  dev: { n: 'Виробництво', d: 'Майстерня, де роблять і вдосконалюють товар.', c: '#7a6a55' }, srv: { n: 'Склад', d: 'Запас товару: без нього нічого продавати.', c: '#8a8f99' },
  mkt: { n: 'Реклама', d: 'Вивіски й реклама привертають покупців.' }, sup: { n: 'Доставка', d: 'Привозить товар до магазину й покупцям.', c: '#2f8f83' },
};
export const spotOf = (k, fmt) => (fmt === 'physical' && PH[k] ? { ...SPOT[k], ...PH[k] } : SPOT[k]);
const SP = k => spotOf(k, C.fmt);
const CHC = { ads: '#ff8fa3', bloggers: '#6aa8ff', social: '#b79bff', seo: '#2fb97a', events: '#ffc83a', wom: '#ffa05a', press: '#5cc9c9' };
const POND = MAP.POND;
const LAMPS = MAP.LAMPS;
const road = (i, j) => i === 5 || j === 5;
const HOUSES = MAP.HOUSES;
const TREES = []; { const taken = new Set([...Object.values(SPOT).map(b => b.at.join(',')), ...POND, ...HOUSES.map(h => h.join(',')), ...LAMPS.map(l => l.join(','))]); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (road(i, j) || taken.has(i + ',' + j)) continue; const r = rnd(i, j); if (r > .78) TREES.push({ i, j, kind: r > .9 ? 1 : 0 }); } }

const nfOf = h => h < 5 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h < 18 ? 0 : h < 20 ? (h - 18) / 2 : 1;
const dusk = h => Math.max(0, 1 - Math.min(Math.abs(h - 18), Math.abs(h - 6.2)) / 1.6);

// що є в компанії зараз: за станом гри
export function cityPlan(S) {
  const phys = S.s.flags.format === 'physical';
  const s = S.s, team = s.team.filter(m => !m.leaving), cnt = r => team.filter(m => m.role === r).length;
  const m = s.mkt || {}, ads = (m.ads || 0) + (m.bloggers || 0) + (m.referral || 0) + (m.events || 0);
  const devN = cnt('dev') + cnt('design'), mktN = cnt('mkt') + cnt('sales');
  const feats = (s.product.built || []).length, launched = !!s.product.launched;
  const out = [];
  out.push({ k: 'hq', h: 62, col: okHex(s.company.color) ? s.company.color : null, lab: s.company.name });
  out.push({ k: 'app', h: 74 + Math.min(6, feats) * 6, build: !launched });
  out.push({ k: 'dev', h: 46 + Math.min(3, devN) * 8 }); // розробка й маркетинг є завжди: з них засновник керує продуктом і рекламою
  if (phys || S.hasFlag?.('infra') || S.activeUsers() > 2000) out.push({ k: 'srv', h: phys ? 44 : 56 });
  out.push({ k: 'mkt', h: 48 + Math.min(3, mktN + (ads > 0 ? 1 : 0)) * 6 });
  out.push({ k: 'sup', h: 36 + Math.min(3, cnt('support')) * 5 }); // і підтримка є завжди: щоб було де найняти першу людину
  const sites = rivalSites(S);
  for (const c of S.rivals()) {
    out.push({ k:'rival', branch:c.id, ...(c.id===1 ? {} : {at:sites[c.id-1]}),
      col:c.owned ? '#159777' : ['#b44a50','#bd643e','#994878','#9c4565'][c.id-1],
      h:[56,62,48,42][c.id-1], lab:c.name, owned:c.owned, strength:c.owned ? 0 : c.weight });
  }
  if (phys && s.phys?.points > 1) {
    out.find(b => b.k === 'app').branch = 1;
    SHOP_SITES.slice(0, s.phys.points - 1).forEach((at,i) =>
      out.push({k:'app', at, branch:i+2, col:PH.app.c, h:[42,42,70,42,56][i]}));
  }
  return out;
}
const position = b => b.at || SP(b.k).at;
const depth = b => position(b)[0] + position(b)[1];
const buildingId = b => b.at ? b.k+b.branch : b.k;

const C = { tool: '', heat: false, build: [], ht: null, htWhy: '', fmt: 'online', raf: 0, cv: null, S: null, L: null, plan: [], t: 0, hour: 10, target: 10, P: [], pk: [], seen: new WeakMap(), hov: null, last: 0, acc: 0, pkAcc: 0, tipEl: null, reduce: false, sp: 1, people: [], cars: [], carAcc: 0, pend: false, crises: [], mood: '', rain: [], leave: [], leaveAcc: 0 };
const preferenceKey = 'edvault-city-graphics';
let preference = 'auto',
  slow = false,
  strained = false,
  misses = 0;
try {
  preference = localStorage.getItem(preferenceKey) || 'auto';
} catch {}
function applyGraphics() {
  const cv = C.cv;
  C.mode = graphicsMode(preference, navigator, slow);
  const select = cv.parentElement.querySelector('.city-quality');
  select.value = preference;
  select.options[0].textContent = 'Авто · ' + (C.mode === 'eco' ? 'легке 3D' : '3D');
  cv.dataset.quality = C.mode;
  const width = surfaceSize(cv.clientWidth || W, window.devicePixelRatio || 1, C.mode);
  if (cv.width !== width || cv.height !== (width * H) / W) {
    cv.width = width;
    cv.height = (width * H) / W;
  }
  C.scene = null;
  if (C.mode !== 'flat') loadCity3D();
  select.hidden = !!C.noGL || !!C.tool || !!C.heat;
}
let observer;
function watchCanvas(cv) {
  C.visible = true;
  if (typeof IntersectionObserver === 'undefined') return;
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (entry.target === C.cv) {
          C.visible = entry.isIntersecting;
          if (C.visible) requestDraw();
        }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) requestDraw();
    });
  }
  observer.disconnect();
  observer.observe(cv);
}
function requestDraw() {
  C.dirty = true;
  if (!C.raf && C.cv?.isConnected && C.visible && !document.hidden) C.raf = requestAnimationFrame(frame);
}

export function cityCelebrate() { // конфеті над містом: щойно виконана місія чи готова функція
  if (C.reduce || C.mode!=='detail' || C.L?.run==='pause' || !renderer3D) return;
  for (let i = 0; i < 60; i++) pt({ type: 'conf', x: 120 + Math.random() * 720, y: -10, vx: (Math.random() - .5) * 60, vy: 60 + Math.random() * 120, g: 40, ttl: 2.4, col: ['#ff8fa3', '#6aa8ff', '#ffd34d', '#2fb97a', '#b79bff'][i % 5] });
  C.flash = 1;
}
const tween = new Map(); // k -> момент появи для анімації зростання

export function cityMarkup(S) {
  C.fmt = S.s.flags.format || 'online';
  const plan = cityPlan(S), people = 1 + S.s.team.filter(m => !m.leaving).length;
  const { level, unlocked, walkers, cars } = cityProgress(S);
  const shops = ON() ? 0 : plan.filter(b => b.k === 'app').length;
  const main = plan.filter(b => !b.at);
  const placeName = b => b.k === 'rival' ? 'Компанії ×'+S.rivalCount : SP(b.k).n + (b.k === 'app' && shops > 1 ? ' ×'+shops : '');
  const places = { hq:'building', app:ON()?'laptop':'tag', dev:ON()?'code':'wrench', srv:ON()?'cube':'box', mkt:'megaphone', sup:ON()?'headset':'fast', rival:'target' };
  const lab = `Рівень ${level+1}. ${unlocked.join(', ')} Місто компанії «${S.s.company.name}»: ${main.map(p => placeName(p).toLowerCase()).join(', ')}. У команді ${people} ${plural(people, 'людина', 'людини', 'людей')}.`;
  return `<canvas class="lv-scene lv-city" width="${W}" height="${H}" role="img" aria-label="${esc(lab)}" data-rivals="${S.rivalCount}" data-owned="${plan.filter(b=>b.owned).length}" data-shops="${shops}" data-level="${level+1}" data-walkers="${walkers}" data-cars="${cars}" data-people="${people}" data-b="${plan.map(p => p.k).join(',')}"></canvas>
    <div class="city-camera" role="group" aria-label="Камера міста">
      <select class="city-quality" aria-label="Графіка міста" title="Легке 3D для слабких ПК. 2D для мінімального навантаження.">
        <option value="auto">Авто</option><option value="eco">Легке 3D</option><option value="detail">Детальне 3D</option><option value="flat">2D</option>
      </select>
      <small>Тягни для повороту й нахилу. Масштабуй коліщатком або двома пальцями.</small>
      ${[['left','Повернути ліворуч','↶'],['right','Повернути праворуч','↷'],['out','Віддалити','−'],['in','Наблизити','+'],['home','Повернути початковий ракурс','Усе місто']].map(([key,title,symbol])=>`${key==='in'?'<span>100%</span>':''}<button type="button" data-camera="${key}" title="${title}" aria-label="${title}">${symbol}</button>`).join('')}
    </div>
    <ul class="sr-only lv-places" aria-label="Будівлі компанії">${main.map(p => `<li><button type="button" data-act="bp" data-k="${p.k}" style="--place:${SP(p.k).c}">${icon(places[p.k],19)}<span>${esc(placeName(p))}</span></button></li>`).join('')}</ul>`;
}

// підключає canvas до стану й запускає (або одноразово малює) сцену
export function paintCity(root, S, L) {
  const cv = root.querySelector('canvas.lv-city'); if (!cv) return;
  // Годинник і автопілот змінюють tick частіше, ніж оновлюється місто.
  // Зміни бізнесу створюють нове полотно під час render().
  if(cv===C.cv && C.S===S && C.L===L && C.run===L.run && C.week===S.s.week &&
     C.tool===(L.tool||'') && C.heat===!!L.heat && C.fmt===(S.s.flags.format||'online')){
    const target=L.tick%2?19:10;
    if(C.target!==target && !ON()) requestDraw();
    C.target=target;
    return;
  }
  C.run=L.run; C.week=S.s.week;
  C.scene=null;
  C.progress = cityProgress(S); C.S = S; C.L = L; C.fmt = S.s.flags.format || 'online'; C.plan = cityPlan(S);
  cv.parentElement.querySelectorAll('.lv-places button').forEach(button => button.setAttribute('aria-expanded',String(L.panel === button.dataset.k)));
  C.tool = !ON() && L.tool ? L.tool : ''; C.heat = !ON() && !!L.heat; C.build = ON() ? [] : builds(S).items; if (!C.tool) C.ht = null;
  const seen = C.seen.get(S.s) || (C.seen.set(S.s, new Set()), C.seen.get(S.s)), first = seen.size === 0;
  for (const p of C.plan) if (!seen.has(buildingId(p))) { seen.add(buildingId(p)); tween.set(buildingId(p), first ? -99 : C.t); }
  C.target = L.tick % 2 ? 19 : 10;
  C.reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (cv !== C.cv) { // нове полотно: прив'язуємо події
    C.cv=cv; C.hov=null; C.tip=null; C.projection=null;
    watchCanvas(cv);
    applyGraphics();
    cv.parentElement.querySelector('.city-quality').addEventListener('change',e=>{
      preference=e.target.value;
      if(!document.documentElement.hasAttribute('data-teacher')){
        try {localStorage.setItem(preferenceKey,preference);}catch{}
      }
      misses=0;
      applyGraphics();
      requestDraw();
    });
    const stage = cv.parentElement; let tip = stage.querySelector('.lv-tip'); if (!tip) { tip = document.createElement('div'); tip.className = 'lv-tip'; tip.hidden = true; stage.appendChild(tip); } C.tipEl = tip;
    cv.addEventListener('mousemove', onMove); cv.addEventListener('mouseleave', () => { C.hov = null; C.ht = null; C.tipEl.hidden = true; cv.style.cursor = ''; requestDraw(); });
    cv.addEventListener('click', e => { onMove(e); if (C.tool && !ON()) { if (C.ht) cv.dispatchEvent(new CustomEvent('city-build', { bubbles: true, detail: { k: C.tool, i: C.ht[0], j: C.ht[1] } })); } else { const r = cv.getBoundingClientRect(); cv.dispatchEvent(new CustomEvent('city-go', { bubbles: true, detail: C.hov ? { k: C.hov, branch:C.hoverBranch, x: (C.mx - r.left) / r.width, y: (C.my - r.top) / r.height } : '' })); } });
    if (C.reduce) C.hour = C.target; // без плавної зміни дня й ночі
  }
  requestDraw();
}

function geo(i, j, Hh, ins) { const [x, y] = px(i, j), w = TW / 2 - ins * 2, d = TH / 2 - ins, cxm = x, cym = y + TH / 2; return { L: [cxm - w, cym], R: [cxm + w, cym], T: [cxm, cym - d], B: [cxm, cym + d], H: Hh, cxm, cym }; }
const lf = (g, u, v) => [g.L[0] + (g.B[0] - g.L[0]) * u, g.L[1] + (g.B[1] - g.L[1]) * u - v];
const rf = (g, u, v) => [g.B[0] + (g.R[0] - g.B[0]) * u, g.B[1] + (g.R[1] - g.B[1]) * u - v];
let cx;
function poly(pts, fill, stroke) { cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); if (fill) { cx.fillStyle = fill; cx.fill(); } if (stroke) { cx.strokeStyle = stroke; cx.stroke(); } }
function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function prism(g, col, z0 = 0) {
  const Hh = g.H;
  poly([[g.L[0], g.L[1] - z0], [g.B[0], g.B[1] - z0], [g.B[0], g.B[1] - Hh], [g.L[0], g.L[1] - Hh]], sh(col, .84));
  poly([[g.R[0], g.R[1] - z0], [g.B[0], g.B[1] - z0], [g.B[0], g.B[1] - Hh], [g.R[0], g.R[1] - Hh]], sh(col, .64));
  poly([[g.L[0], g.L[1] - Hh], [g.T[0], g.T[1] - Hh], [g.R[0], g.R[1] - Hh], [g.B[0], g.B[1] - Hh]], sh(col, 1.12));
}

function skyline(nf) { const col = mix('#c9ced8', '#4a4d56', nf); for (let k = 0; k < 22; k++) { const w = 34 + rnd(k, 5) * 30, h = 40 + rnd(k, 6) * 110, x = k * 46 - 10; cx.fillStyle = col; cx.fillRect(x, 360 - h, w, h); cx.fillStyle = nf > .4 ? 'rgba(255,224,140,.8)' : 'rgba(255,255,255,.5)'; for (let r = 0; r < h / 16; r++) for (let c = 0; c < w / 12; c++) if (rnd(k * 9 + r, c) > .45) cx.fillRect(x + 4 + c * 12, 360 - h + 6 + r * 14, 5, 7); } }
function skyOn() { // цифрова ніч: зорі, вогні далекого міста, сяйво обрію
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#060a18'); g.addColorStop(.55, '#111b3f'); g.addColorStop(1, '#1f2f66'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  for (let k = 0; k < 70; k++) { const tw = .5 + .5 * Math.sin(C.t * 1.6 + k); cx.fillStyle = `rgba(255,255,255,${.25 + .5 * tw})`; cx.fillRect(rnd(k, 1) * W, rnd(k, 2) * 300, k % 6 ? 1.4 : 2.2, k % 6 ? 1.4 : 2.2); }
  for (let k = 0; k < 24; k++) { const w = 30 + rnd(k, 5) * 34, h = 50 + rnd(k, 6) * 130, x = k * 42 - 12; cx.fillStyle = '#0e1736'; cx.fillRect(x, 400 - h, w, h); for (let r = 0; r < h / 15; r++) for (let c = 0; c < w / 11; c++) { const v = rnd(k * 9 + r, c); if (v > .55) { cx.fillStyle = v > .85 ? 'rgba(127,180,255,.55)' : 'rgba(255,216,107,.5)'; cx.fillRect(x + 4 + c * 11, 400 - h + 6 + r * 14, 4, 6); } } }
  const hz = cx.createLinearGradient(0, 340, 0, 440); hz.addColorStop(0, 'rgba(91,140,255,0)'); hz.addColorStop(1, 'rgba(91,140,255,.3)'); cx.fillStyle = hz; cx.fillRect(0, 340, W, 100);
}
function sky(nf, dk) {
  if (ON()) return skyOn();
  const top = mix(mix('#b6d5f1', '#f6b98c', dk), '#262830', nf), bot = mix(mix('#f4f0e6', '#fde1c8', dk), '#454851', nf), g = cx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bot); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const hr = C.hour, day = hr >= 6 && hr <= 19, u = day ? (hr - 6) / 13 : ((hr < 6 ? hr + 24 : hr) - 19) / 11, sx = 70 + u * 820, sy = 330 - Math.sin(u * Math.PI) * 250;
  if (day) { const gl = cx.createRadialGradient(sx, sy, 4, sx, sy, 90); gl.addColorStop(0, 'rgba(255,240,190,.9)'); gl.addColorStop(1, 'rgba(255,240,190,0)'); cx.fillStyle = gl; cx.beginPath(); cx.arc(sx, sy, 90, 0, 7); cx.fill(); cx.fillStyle = '#fff3b8'; cx.beginPath(); cx.arc(sx, sy, 18, 0, 7); cx.fill(); }
  else { for (let k = 0; k < 46; k++) { const tw = .5 + .5 * Math.sin(C.t * 2 + k); cx.fillStyle = `rgba(255,255,255,${(.3 + .5 * tw) * nf})`; cx.fillRect(rnd(k, 1) * W, rnd(k, 2) * 300, 1.6, 1.6); } cx.fillStyle = '#eceff4'; cx.beginPath(); cx.arc(sx, sy, 15, 0, 7); cx.fill(); cx.fillStyle = bot; cx.beginPath(); cx.arc(sx + 6, sy - 3, 13, 0, 7); cx.fill(); }
  if (C.fmt === 'physical') skyline(nf);
  [[0, 90, 70, 8], [1, 150, 95, 5], [2, 60, 58, 11], [3, 210, 80, 6]].forEach(([k, y, r, s]) => { const x = ((k * 330 + C.t * s) % 1300) - 170; cx.fillStyle = `rgba(255,255,255,${.85 - nf * .55})`; [[0, 0, 1], [.7, -.15, .7], [-.7, -.1, .65], [1.3, .05, .5]].forEach(([a, b, c]) => { cx.beginPath(); cx.ellipse(x + a * r, y + b * r * .4, r * c, r * .34 * c + 4, 0, 0, 7); cx.fill(); }); });
}
const ON = () => C.fmt !== 'physical'; // онлайн-бізнес малюється як нічний «цифровий кампус», фізичний як зелене місто
function shadowEllipse(w, y) { cx.fillStyle = 'rgba(0,0,0,.10)'; cx.beginPath(); cx.ellipse(OX, y, w, 22, 0, 0, 7); cx.fill(); }
function islandP() { // зелений острів із землею й скелею під ним
  const Bq = px(N, 0), Cc = px(N, N), D = px(0, N), th = 26, tip = [Cc[0], Cc[1] + th + 66];
  shadowEllipse(330, OY + N * TH + th + 100);
  poly([[D[0], D[1] + th], [Cc[0], Cc[1] + th], tip], '#6a4c2f'); poly([[Cc[0], Cc[1] + th], [Bq[0], Bq[1] + th], tip], '#4a3320');
  poly([[D[0] + 90, D[1] + th + 14], [Cc[0] - 14, Cc[1] + th + 6], [Cc[0] - 8, Cc[1] + th + 50]], 'rgba(255,255,255,.07)');
  poly([D, Cc, [Cc[0], Cc[1] + th], [D[0], D[1] + th]], '#96714a'); poly([Cc, Bq, [Bq[0], Bq[1] + th], [Cc[0], Cc[1] + th]], '#765536');
  poly([D, Cc, [Cc[0], Cc[1] + 6], [D[0], D[1] + 6]], '#78a857'); poly([Cc, Bq, [Bq[0], Bq[1] + 6], [Cc[0], Cc[1] + 6]], '#5f8f45');
}
function islandOn() { // темна платформа з неоновим краєм і сяйвом знизу
  const Bq = px(N, 0), Cc = px(N, N), D = px(0, N), th = 20, by = OY + N * TH + th;
  const gl = cx.createRadialGradient(OX, by + 40, 10, OX, by + 40, 330); gl.addColorStop(0, `rgba(80,140,255,${.38 + .08 * Math.sin(C.t * 2)})`); gl.addColorStop(1, 'rgba(80,140,255,0)');
  cx.fillStyle = gl; cx.beginPath(); cx.ellipse(OX, by + 40, 330, 70, 0, 0, 7); cx.fill();
  cx.strokeStyle = 'rgba(110,231,255,.22)'; cx.lineWidth = 2; for (let k = 0; k < 7; k++) { const x = OX - 270 + k * 90 + Math.sin(C.t + k) * 4; cx.beginPath(); cx.moveTo(x, by + 4); cx.lineTo(OX + (x - OX) * .5, by + 70 + (k % 3) * 14); cx.stroke(); } cx.lineWidth = 1;
  poly([D, Cc, [Cc[0], Cc[1] + th], [D[0], D[1] + th]], '#18234f'); poly([Cc, Bq, [Bq[0], Bq[1] + th], [Cc[0], Cc[1] + th]], '#0f1838');
  cx.strokeStyle = 'rgba(110,231,255,.9)'; cx.lineWidth = 2.2; cx.beginPath(); cx.moveTo(D[0], D[1]); cx.lineTo(Cc[0], Cc[1]); cx.lineTo(Bq[0], Bq[1]); cx.stroke(); cx.lineWidth = 1;
}
function island() { return ON() ? islandOn() : islandP(); }
const gq = (i, j, a, b) => px(i + a, j + b);
function quad(i, j, a0, b0, a1, b1, col) { poly([gq(i, j, a0, b0), gq(i, j, a1, b0), gq(i, j, a1, b1), gq(i, j, a0, b1)], col); }
function ripple(i, j, col) { const [x, y] = px(i + .5, j + .5); for (let q = 0; q < 2; q++) { const k = (C.t * .7 + q * .5) % 1; cx.strokeStyle = col.replace('A', (.6 * (1 - k)).toFixed(2)); cx.beginPath(); cx.ellipse(x, y, 6 + k * 18, 3 + k * 9, 0, 0, 7); cx.stroke(); } }
function tileP(i, j) {
  const A = px(i, j), B = px(i + 1, j), Cc = px(i + 1, j + 1), D = px(i, j + 1), r = rnd(i, j);
  if (POND.includes(i + ',' + j)) { poly([A, B, Cc, D], mix('#5fb8e8', '#3a8fcb', r)); ripple(i, j, 'rgba(255,255,255,A)'); return; }
  if (road(i, j)) {
    poly([A, B, Cc, D], '#5d616b'); const d = .14, al = i === 5 && j !== 5, ac = j === 5 && i !== 5;
    if (al) { quad(i, j, 0, 0, d, 1, '#b9bcc4'); quad(i, j, 1 - d, 0, 1, 1, '#b9bcc4'); } else if (ac) { quad(i, j, 0, 0, 1, d, '#b9bcc4'); quad(i, j, 0, 1 - d, 1, 1, '#b9bcc4'); }
    cx.strokeStyle = '#f1e8b0'; cx.lineWidth = 1.8; cx.setLineDash([7, 8]); cx.beginPath();
    if (al) { const a = gq(i, j, .5, .06), b = gq(i, j, .5, .94); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); } else if (ac) { const a = gq(i, j, .06, .5), b = gq(i, j, .94, .5); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); }
    cx.stroke(); cx.setLineDash([]); cx.lineWidth = 1;
    if (i === 5 && (j === 4 || j === 6)) for (let k = 0; k < 5; k++) quad(i, j, .16, .12 + k * .17, .84, .2 + k * .17, 'rgba(255,255,255,.72)');
    if (j === 5 && (i === 4 || i === 6)) for (let k = 0; k < 5; k++) quad(i, j, .12 + k * .17, .16, .2 + k * .17, .84, 'rgba(255,255,255,.72)');
    return;
  }
  poly([A, B, Cc, D], mix((i + j) % 2 ? '#98c876' : '#8fc16d', '#86b866', r * .6));
  for (let q = 0; q < 3; q++) { const [gx, gy] = px(i + .2 + rnd(i * 3 + q, j) * .6, j + .2 + rnd(i, j * 3 + q) * .6); cx.strokeStyle = 'rgba(70,120,50,.55)'; cx.beginPath(); cx.moveTo(gx, gy); cx.lineTo(gx - 1.2, gy - 4); cx.moveTo(gx + 2.5, gy); cx.lineTo(gx + 3.5, gy - 3.5); cx.stroke(); }
}
function tileOn(i, j) {
  const A = px(i, j), B = px(i + 1, j), Cc = px(i + 1, j + 1), D = px(i, j + 1), r = rnd(i, j), t = C.t;
  if (POND.includes(i + ',' + j)) { poly([A, B, Cc, D], '#0e5f78'); ripple(i, j, 'rgba(110,231,255,A)'); return; }
  cx.lineWidth = 1;
  if (road(i, j)) {
    poly([A, B, Cc, D], '#1b2a5e', 'rgba(110,231,255,.3)');
    cx.save(); cx.strokeStyle = 'rgba(110,231,255,.9)'; cx.shadowColor = '#6ee7ff'; cx.shadowBlur = 6; cx.lineWidth = 2.2; cx.setLineDash([7, 10]); cx.lineDashOffset = -t * 30 * (i === 5 ? -1 : 1); cx.beginPath();
    if (i === 5) { const a = gq(i, j, .5, .06), b = gq(i, j, .5, .94); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); } else { const a = gq(i, j, .06, .5), b = gq(i, j, .94, .5); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); } cx.stroke(); cx.restore();
    return;
  }
  poly([A, B, Cc, D], (i + j) % 2 ? '#111a3c' : '#0e1633', 'rgba(90,140,255,.2)');
  if (r > .72) { const [x0, y0] = px(i + .5, j + .5), [x1, y1] = px(i + (r > .86 ? 1 : .5), j + (r > .86 ? .5 : 1)); cx.strokeStyle = 'rgba(110,231,255,.28)'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); cx.fillStyle = 'rgba(110,231,255,.6)'; cx.beginPath(); cx.arc(x0, y0, 1.6, 0, 7); cx.fill(); }
}
const tile = (i, j, x, y) => (ON() ? tileOn(i, j) : tileP(i, j));
function crystal(o) {
  const [x, y] = px(o.i, o.j), yy = y + TH / 2 + 4, s = o.kind ? 1.3 : 1, pu = .6 + .4 * Math.sin(C.t * 2 + o.i * 3);
  cx.fillStyle = `rgba(110,231,255,${.14 * pu})`; cx.beginPath(); cx.ellipse(x, yy, 18 * s, 7 * s, 0, 0, 7); cx.fill();
  [[0, 30, 9, '#3b7bd6', '#6ee7ff'], [-9, 18, 6, '#7a63d8', '#a99bff'], [8, 20, 6, '#2aa3b8', '#7df0ff']].forEach(([dx, h, w, c1, c2]) => {
    const X = x + dx * s, hh = h * s, ww = w * s; poly([[X, yy - hh], [X - ww, yy - hh * .45], [X, yy], [X + ww, yy - hh * .45]], c1); poly([[X, yy - hh], [X + ww, yy - hh * .45], [X, yy]], c2);
  });
}
function tree(o, nf) {
  if (ON()) return crystal(o);
  const [x, y] = px(o.i, o.j), yy = y + TH / 2 + 4, sway = Math.sin(C.t * 1.1 + o.i * 2) * 1.6, s = o.kind ? 1.25 : 1;
  cx.fillStyle = 'rgba(0,0,0,.16)'; cx.beginPath(); cx.ellipse(x + 8, yy, 14 * s, 5 * s, 0, 0, 7); cx.fill(); cx.fillStyle = '#7a5230'; cx.fillRect(x - 2, yy - 14 * s, 4, 14 * s);
  [[-8, -22, 12, '#3f8f48'], [8, -24, 12, '#4aa355'], [sway, -33, 13, '#58b565']].forEach(([dx, dy, r, c]) => { cx.fillStyle = sh(c, 1 - nf * .22); cx.beginPath(); cx.arc(x + dx + sway * (dy < -30 ? 1 : .3), yy + dy * s, r * s * .9, 0, 7); cx.fill(); });
  cx.fillStyle = `rgba(150,210,140,${.55 - nf * .4})`; cx.beginPath(); cx.arc(x - 3 + sway, yy - 36 * s, 4.5 * s, 0, 7); cx.fill();
}
function lamp(l, nf) {
  const [x, y] = px(l[0], l[1]), yy = y + TH / 2 + 3; cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(x + 4, yy, 6, 2.4, 0, 0, 7); cx.fill();
  if (ON()) { cx.fillStyle = '#2a3a78'; cx.fillRect(x - 1, yy - 30, 2.4, 30); cx.fillStyle = '#6ee7ff'; cx.shadowColor = '#6ee7ff'; cx.shadowBlur = 10; cx.beginPath(); cx.arc(x, yy - 32, 3.4, 0, 7); cx.fill(); cx.shadowBlur = 0; return; }
  cx.fillStyle = '#4a5366'; cx.fillRect(x - 1, yy - 30, 2.4, 30); cx.fillRect(x - 1, yy - 31, 8, 2); cx.fillStyle = nf > .3 ? '#ffe9a0' : '#fff6d0'; cx.beginPath(); cx.arc(x + 6, yy - 27, 3, 0, 7); cx.fill();
}
function house(h, nf) { // житловий будинок: фон міста й джерело покупців
  const g = geo(h[0], h[1], 22, 9), col = '#efe3c4', Hh = 22, A = [g.cxm, g.cym - Hh - 15];
  poly([g.R, g.B, [g.B[0] + 5, g.B[1] + 2], [g.R[0] + 5, g.R[1] + 2]], 'rgba(40,50,30,.16)'); prism(g, col);
  for (let k = 0; k < 2; k++) { const u0 = .14 + k * .4; poly([lf(g, u0, 9), lf(g, u0 + .26, 9), lf(g, u0 + .26, 18), lf(g, u0, 18)], nf > .4 ? '#ffd873' : '#cfe8fb'); }
  poly([lf(g, .74, 0), lf(g, .9, 0), lf(g, .9, 13), lf(g, .74, 13)], '#8a5a36'); poly([rf(g, .25, 9), rf(g, .6, 9), rf(g, .6, 17), rf(g, .25, 17)], nf > .4 ? '#ffd873' : '#cfe8fb');
  const T = [g.L[0], g.L[1] - Hh], Tp = [g.T[0], g.T[1] - Hh], R = [g.R[0], g.R[1] - Hh], Bt = [g.B[0], g.B[1] - Hh];
  poly([T, Tp, A], '#b8433a'); poly([Tp, R, A], '#a63a31'); poly([T, Bt, A], '#c0463c'); poly([Bt, R, A], '#963229');
  cx.fillStyle = '#9c7a62'; cx.fillRect(g.cxm + 8, g.cym - Hh - 14, 5, 12);
}
function person(p) {
  const [x, y] = px(p.i, p.j), yy = y + TH / 2, ph = C.t * 10 + p.ph, s = 1.15;
  cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(x, yy + 2, 6, 2.6, 0, 0, 7); cx.fill();
  cx.strokeStyle = '#2b3245'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(x - 1.5, yy - 6); cx.lineTo(x - 1.5 + Math.sin(ph) * 2, yy); cx.moveTo(x + 1.5, yy - 6); cx.lineTo(x + 1.5 - Math.sin(ph) * 2, yy); cx.stroke(); cx.lineWidth = 1;
  cx.fillStyle = p.col; rr(x - 4 * s, yy - 15 * s, 8 * s, 10 * s, 3); cx.fill(); cx.fillStyle = '#f1c9a5'; cx.beginPath(); cx.arc(x, yy - 18.5 * s, 3.8 * s, 0, 7); cx.fill(); cx.fillStyle = p.hair; cx.beginPath(); cx.arc(x, yy - 19.5 * s, 3.8 * s, Math.PI, 0); cx.fill();
  if (C.fmt === 'physical') { cx.fillStyle = '#e8c93a'; cx.fillRect(x + 3.5, yy - 9 + Math.sin(ph) * .6, 5, 6); cx.strokeStyle = '#8a6d00'; cx.beginPath(); cx.moveTo(x + 4.5, yy - 9); cx.lineTo(x + 6, yy - 12); cx.lineTo(x + 7.5, yy - 9); cx.stroke(); }
  else { cx.fillStyle = '#1d2330'; cx.fillRect(x + 3.5, yy - 12 + Math.sin(ph) * .6, 3, 5); cx.fillStyle = '#bfe0ff'; cx.fillRect(x + 4, yy - 11.5 + Math.sin(ph) * .6, 1.6, 3); }
}
function shopFront(g, nf) {
  poly([lf(g, .1, 8), lf(g, .9, 8), lf(g, .9, g.H * .5), lf(g, .1, g.H * .5)], nf > .4 ? '#ffe9a8' : '#cfe8f7'); poly([lf(g, .62, 8), lf(g, .84, 8), lf(g, .84, g.H * .42), lf(g, .62, g.H * .42)], '#2b3245');
  for (let k = 0; k < 6; k++) { const u0 = .05 + k * .15; poly([lf(g, u0, g.H * .5 + 14), lf(g, u0 + .15, g.H * .5 + 14), lf(g, u0 + .15, g.H * .5 - 2), lf(g, u0, g.H * .5 - 2)], k % 2 ? '#fff' : '#c0508f'); }
  for (let r = 0; r < 2; r++) poly([rf(g, .18, 26 + r * 18), rf(g, .5, 26 + r * 18), rf(g, .5, 36 + r * 18), rf(g, .18, 36 + r * 18)], nf > .4 ? '#ffd873' : '#cfe3fa');
}
function whDoors(g) {
  for (let k = 0; k < 3; k++) { const u0 = .08 + k * .3; poly([lf(g, u0, 3), lf(g, u0 + .24, 3), lf(g, u0 + .24, g.H * .6), lf(g, u0, g.H * .6)], '#9aa3b0'); for (let r = 0; r < 5; r++) { cx.strokeStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.moveTo(...lf(g, u0, 3 + r * (g.H * .6 - 3) / 5)); cx.lineTo(...lf(g, u0 + .24, 3 + r * (g.H * .6 - 3) / 5)); cx.stroke(); } }
  poly([rf(g, .15, 12), rf(g, .4, 12), rf(g, .4, 24), rf(g, .15, 24)], '#cfd4dc'); poly([rf(g, .55, 12), rf(g, .8, 12), rf(g, .8, 24), rf(g, .55, 24)], '#cfd4dc');
}
function windows(g, b, nf) {
  const rows = Math.max(1, Math.floor((g.H - 22) / 16));
  for (const face of [0, 1]) for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
    const u0 = .17 + c * .38, u1 = u0 + .24, v0 = 12 + r * 16 + 8, v1 = v0 + 9, f = face ? rf : lf, lit = rnd(b.at[0] * 7 + r * 3 + face, b.at[1] * 5 + c) > .35;
    const col = nf > .4 ? (lit ? '#ffd873' : '#4b5163') : mix('#cfe3fa', '#9cc0ea', (r % 2) * .4);
    poly([f(g, u0, v0), f(g, u1, v0), f(g, u1, v1), f(g, u0, v1)], face ? sh(col, .8) : col);
    if (nf < .4) poly([f(g, u0, v1), f(g, u0 + .07, v1), f(g, u0, v1 - 5)], 'rgba(255,255,255,.55)');
  }
}
function pt(o) { if (C.P.length < 120) C.P.push({ age: 0, ...o }); }
function roofP(b, g, top) {
  const [x, y] = top;
  if (b.k === 'dev') { cx.fillStyle = '#5a5f6a'; cx.fillRect(x + 4, y - 26, 8, 26); cx.fillStyle = '#8a2f2f'; cx.fillRect(x + 3, y - 28, 10, 4); if (!C.reduce && Math.random() < .12 * C.sp) pt({ type: 'dust', x: x + 8, y: y - 30, vy: -14, ttl: 1.8 }); return true; }
  if (b.k === 'app') {
    cx.fillStyle = '#6a7280'; cx.fillRect(x - 1.5, y - 24, 3, 26);
    return true;
  }
  if (b.k === 'srv') { cx.fillStyle = '#b9a07a'; for (let k = 0; k < 3; k++) cx.fillRect(x - 14 + k * 10, y - 8 - (k % 2) * 6, 9, 9); cx.strokeStyle = '#8a6d3a'; for (let k = 0; k < 3; k++) cx.strokeRect(x - 14 + k * 10, y - 8 - (k % 2) * 6, 9, 9); return true; }
  if (b.k === 'sup') { cx.fillStyle = '#b9a07a'; cx.fillRect(x - 7, y - 8, 14, 10); cx.strokeStyle = '#8a6d3a'; cx.strokeRect(x - 7, y - 8, 14, 10); cx.beginPath(); cx.moveTo(x, y - 8); cx.lineTo(x, y + 2); cx.stroke(); return true; }
  return false;
}
function roofR(b, g, top) {
  const [x, y] = top;
  cx.fillStyle = '#e9ecf3'; cx.fillRect(x - 1.2, y - 24, 2.4, 24); poly([[x + 1.2, y - 24], [x + 16 + Math.sin(C.t * 3) * 2, y - 20], [x + 1.2, y - 14]], b.owned ? '#30d698' : '#e63c50');
  poly([[x - 16, y - 4], [x + 16, y + 10], [x + 16, y + 3], [x - 16, y - 11]], b.owned ? '#115344' : '#3a1f1f'); cx.fillStyle = '#ffd34d'; cx.font = 'bold 9px system-ui'; cx.textAlign = 'center'; cx.fillText(b.owned ? 'НАШІ' : 'АКЦІЯ', x, y + 3);
}
function roof(b, g, top, nf) {
  if (b.k === 'rival') return roofR(b, g, top);
  if (C.fmt === 'physical' && roofP(b, g, top)) return;
  const [x, y] = top, t = C.t;
  if (b.k === 'hq') { cx.fillStyle = '#e9ecf3'; cx.fillRect(x - 1.2, y - 26, 2.4, 26); poly([[x + 1.2, y - 26], [x + 15 + Math.sin(t * 4) * 1.5, y - 23], [x + 1.2, y - 17]], '#e8c93a'); }
  else if (b.k === 'app') {
    const sc = (f, u0, u1, v0, v1) => poly([f(g, u0, v0), f(g, u1, v0), f(g, u1, v1), f(g, u0, v1)], '#fff'); sc(lf, .14, .86, g.H * .45, g.H * .9);
    for (let k = 0; k < 5; k++) { const u0 = .2 + k * .13, hh = g.H * (.5 + .06 * ((k * 5 + Math.floor(t * 1.4)) % 5 + 1) * .55); poly([lf(g, u0, g.H * .5), lf(g, u0 + .08, g.H * .5), lf(g, u0 + .08, hh), lf(g, u0, hh)], '#3d5afe'); }
    cx.fillStyle = '#e9ecf3'; cx.fillRect(x - 1, y - 24, 2, 24); cx.fillStyle = Math.floor(t * 2) % 2 ? '#ff5a5a' : '#ffb0b0'; cx.beginPath(); cx.arc(x, y - 25, 2.8, 0, 7); cx.fill();
  } else if (b.k === 'dev') { poly([[x - 10, y - 1], [x + 10, y + 9], [x + 10, y + 3], [x - 10, y - 7]], '#2b3245'); cx.fillStyle = '#9cf0b5'; for (let k = 0; k < 3; k++) cx.fillRect(x - 7 + k * 2, y - 4 + k * 1.2 + (k % 2) * .5, 5 - (k % 2) * 2, 1.4); if (!C.reduce && Math.random() < .04 * C.sp) pt({ type: 'code', x: x + (Math.random() - .5) * 22, y: y - 10, vy: -18, ttl: 1.6, txt: ['{}', '</>', '()=>', '01'][Math.floor(Math.random() * 4)] }); }
  else if (b.k === 'srv') { for (let r = 0; r < Math.floor((g.H - 16) / 12); r++) for (const f of [lf, rf]) { const lit = Math.sin(t * 5 + r * 2.1 + (f === rf ? 1.7 : 0)) > -.2; poly([f(g, .2, 10 + r * 12), f(g, .8, 10 + r * 12), f(g, .8, 17 + r * 12), f(g, .2, 17 + r * 12)], f === lf ? '#1b3a35' : '#15302b'); cx.fillStyle = lit ? '#7dffb0' : '#2f6a55'; const [a, c] = f(g, .3, 13.5 + r * 12); cx.fillRect(a - 1.5, c - 1.5, 3, 3); } }
  else if (b.k === 'mkt') { cx.fillStyle = '#6a7280'; cx.fillRect(x - 1.5, y - 8, 3, 12); poly([[x - 26, y - 34], [x + 26, y - 34], [x + 26, y - 8], [x - 26, y - 8]], '#fff', '#c8ccd6'); const cols = ['#e8833a', '#f7b955', '#3d5afe', '#1f9d6a']; for (let k = 0; k < 4; k++) { const hh = y - 30 + Math.abs(Math.sin(t * 1.5 + k)) * -6; poly([[x - 22 + k * 11, y - 12], [x - 14 + k * 11, y - 12], [x - 14 + k * 11, hh], [x - 22 + k * 11, hh]], cols[k]); } }
  else if (b.k === 'sup') { cx.strokeStyle = '#e9ecf3'; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y + 1, 10, Math.PI, 0); cx.stroke(); cx.fillStyle = '#1d2330'; cx.fillRect(x - 13, y, 5, 6); cx.fillRect(x + 8, y, 5, 6); cx.lineWidth = 1; }
}

const BH = { ad: 0, store: 34, work: 36, cafe: 30 };
const BCOL = { store: '#b4bac4', work: '#c98d5a', cafe: '#e8b86b' };
const bHeight = x => (BH[x.t] || 0) + (x.lvl - 1) * 7;
function bItem(x, nf, ghost) { // споруда, яку збудував гравець
  const H = bHeight(x), g = geo(x.i, x.j, H, x.t === 'ad' ? 1.5 : 5), g0 = geo(x.i, x.j, 0, x.t === 'ad' ? 1.5 : 5);
  if (ghost) cx.globalAlpha = .6;
  poly([g0.R, g0.B, [g0.B[0] + 10, g0.B[1] + 4], [g0.R[0] + 10, g0.R[1] + 4]], 'rgba(40,50,30,.16)');
  if (x.t === 'ad') {
    const z0 = 24, z1 = 50 + (x.lvl - 1) * 6;
    for (const u of [.14, .86]) { const p = lf(g0, u, 0); cx.fillStyle = '#6b6f78'; cx.fillRect(p[0] - 2, p[1] - z0, 4, z0); }
    const q = [lf(g0, .04, z0), lf(g0, .96, z0), lf(g0, .96, z1), lf(g0, .04, z1)];
    poly(q, '#e8505b', '#1c1c1c'); poly([q[0], q[1], [q[1][0], q[1][1] - (z1 - z0) * .45], [q[0][0], q[0][1] - (z1 - z0) * .45]], '#f08a3a');
    cx.save(); cx.transform(1, .5, 0, 1, q[0][0] + 5, q[0][1] - 8); cx.fillStyle = '#fff'; cx.font = 'bold 8px system-ui'; cx.textAlign = 'left'; cx.fillText('АКЦІЯ', 0, -(z1 - z0) * .45 - 3); cx.restore();
  } else {
    prism(geo(x.i, x.j, 3, 1.5), '#d9dce4');
    const gg = geo(x.i, x.j, H, 5); prism(gg, BCOL[x.t], 3);
    if (x.t === 'store') { whDoors(gg); poly([lf(gg, .1, H * .8), lf(gg, .9, H * .8), lf(gg, .9, H * .83), lf(gg, .1, H * .83)], 'rgba(0,0,0,.18)'); }
    else if (x.t === 'work') { windows(gg, { at: [x.i, x.j] }, nf); poly([rf(gg, .15, 3), rf(gg, .8, 3), rf(gg, .8, H * .55), rf(gg, .15, H * .55)], '#5b3a22');
      const tx = gg.cxm - 12, ty = gg.cym - H - 4; cx.fillStyle = '#8b6f5a'; cx.fillRect(tx, ty - 22, 7, 22); cx.fillStyle = '#6b5443'; cx.fillRect(tx - 1, ty - 24, 9, 3);
      if (!ghost && !C.reduce && Math.random() < .05 * C.sp) pt({ type: 'dust', x: tx + 3, y: ty - 26, vy: -16, ttl: 1.8 }); }
    else { poly([lf(gg, .08, 3), lf(gg, .66, 3), lf(gg, .66, H * .55), lf(gg, .08, H * .55)], nf > .4 ? '#ffe9a8' : '#cfe8f7'); poly([lf(gg, .72, 3), lf(gg, .9, 3), lf(gg, .9, H * .5), lf(gg, .72, H * .5)], '#5b3a22');
      for (let k = 0; k < 6; k++) { const u0 = .04 + k * .16; poly([lf(gg, u0, H * .5 + 12), lf(gg, u0 + .16, H * .5 + 12), lf(gg, u0 + .16, H * .5), lf(gg, u0, H * .5)], k % 2 ? '#fff' : '#2f8f83'); }
      poly([rf(gg, .2, 8), rf(gg, .6, 8), rf(gg, .6, 20), rf(gg, .2, 20)], nf > .4 ? '#ffd873' : '#cfe3fa'); }
    for (let k = 0; k < x.lvl; k++) { cx.fillStyle = '#ffd34d'; cx.strokeStyle = '#a98a00'; cx.beginPath(); cx.arc(gg.cxm - (x.lvl - 1) * 6 + k * 12, gg.cym - H - 12, 3.4, 0, 7); cx.fill(); cx.stroke(); }
  }
  if (!ghost && C.hov === 'b:' + x.id) { cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(g.L[0], g.L[1] - 3); cx.lineTo(g.L[0], g.L[1] - H - 4); cx.lineTo(g.T[0], g.T[1] - H - 4); cx.lineTo(g.R[0], g.R[1] - H - 4); cx.lineTo(g.R[0], g.R[1] - 3); cx.stroke(); cx.lineWidth = 1; }
  cx.globalAlpha = 1;
}
const dia = (i, j) => [px(i, j), px(i + 1, j), px(i + 1, j + 1), px(i, j + 1)];
function building(b, grow, nf) {
  const sp = b.at ? b : SP(b.k), col = b.col || sp.c, e = 1 - Math.pow(1 - grow, 3), Hh = Math.max(4, b.h * e * (b.build ? .55 : 1)), at = sp.at;
  const g0 = geo(at[0], at[1], 0, 4.5); poly([g0.R, g0.B, [g0.B[0] + Hh * .5, g0.B[1] + Hh * .18], [g0.R[0] + Hh * .5, g0.R[1] + Hh * .18]], 'rgba(40,50,30,.16)');
  prism(geo(at[0], at[1], 5, 1.5), ON() ? '#1c2a5a' : '#d9dce4');
  const g = geo(at[0], at[1], Hh, 4.5); prism(g, col, 5);
  if (grow < 1 || b.build) {
    cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 1.4;
    for (let k = 1; k < 5; k++) { const v = Hh * k / 5; cx.beginPath(); cx.moveTo(...lf(g, 0, v)); cx.lineTo(...lf(g, 1, v)); cx.lineTo(...rf(g, 1, v)); cx.stroke(); }
    for (let k = 0; k <= 3; k++) { cx.beginPath(); cx.moveTo(...lf(g, k / 3, 0)); cx.lineTo(...lf(g, k / 3, Hh)); cx.stroke(); } cx.lineWidth = 1;
    if (!C.reduce && Math.random() < .3 * C.sp) pt({ type: 'dust', x: g.cxm + (Math.random() - .5) * 50, y: g.cym + 6, vy: -12, ttl: 1.1 });
    label(b, g.cxm, g.cym - Hh - 14); return;
  }
  if (ON()) { cx.save(); cx.strokeStyle = 'rgba(140,220,255,.9)'; cx.shadowColor = '#6ee7ff'; cx.shadowBlur = 8; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(g.L[0], g.L[1] - 5); cx.lineTo(g.L[0], g.L[1] - Hh); cx.lineTo(g.T[0], g.T[1] - Hh); cx.lineTo(g.R[0], g.R[1] - Hh); cx.lineTo(g.R[0], g.R[1] - 5); cx.moveTo(g.B[0], g.B[1] - 5); cx.lineTo(g.B[0], g.B[1] - Hh); cx.moveTo(g.L[0], g.L[1] - Hh); cx.lineTo(g.B[0], g.B[1] - Hh); cx.lineTo(g.R[0], g.R[1] - Hh); cx.stroke(); cx.restore(); }
  const cr = geo(at[0], at[1], Hh + 4, 3);
  poly([[cr.L[0], cr.L[1] - Hh], [cr.B[0], cr.B[1] - Hh], [cr.B[0], cr.B[1] - Hh - 4], [cr.L[0], cr.L[1] - Hh - 4]], sh('#f3f4f8', .9)); poly([[cr.R[0], cr.R[1] - Hh], [cr.B[0], cr.B[1] - Hh], [cr.B[0], cr.B[1] - Hh - 4], [cr.R[0], cr.R[1] - Hh - 4]], sh('#f3f4f8', .7));
  poly([[cr.L[0], cr.L[1] - Hh - 4], [cr.T[0], cr.T[1] - Hh - 4], [cr.R[0], cr.R[1] - Hh - 4], [cr.B[0], cr.B[1] - Hh - 4]], sh(col, 1.22));
  if (C.fmt === 'physical' && b.k === 'app') shopFront(g, nf); else if (C.fmt === 'physical' && b.k === 'srv') whDoors(g); else windows(g, { at }, nf);
  poly([lf(g, .4, 5), lf(g, .6, 5), lf(g, .6, 19), lf(g, .4, 19)], '#2b3245'); poly([lf(g, .4, 19), lf(g, .6, 19), lf(g, .6, 22), lf(g, .4, 22)], '#fff');
  if (b.at && !b.branch) return; // фонові будинки без підписів та дій компанії
  const top = [g.cxm, g.cym - Hh - 4]; roof(b, g, top, nf);
  if (C.hov === b.k && C.hoverBranch === b.branch) { cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(g.L[0], g.L[1] - 5); cx.lineTo(g.L[0], g.L[1] - Hh - 4); cx.lineTo(g.T[0], g.T[1] - Hh - 4); cx.lineTo(g.R[0], g.R[1] - Hh - 4); cx.lineTo(g.R[0], g.R[1] - 5); cx.stroke(); cx.lineWidth = 1; }
  label(b, top[0], top[1] - (b.k === 'app' ? (ON() ? 46 : 30) : b.k === 'hq' ? 44 : b.k === 'mkt' ? 46 : 34), col);
}
function label(b, x, y, col) {
  const sp = SP(b.k), lab = b.k === 'rival' ? (b.owned ? '✓ ' : '') + b.lab : b.branch ? 'Магазин №'+b.branch : b.k === 'hq' && b.lab ? (b.lab.length > 17 ? b.lab.slice(0, 16) + '…' : b.lab) : sp.n + (b.build ? ' (скоро)' : '');
  cx.font = '700 13px Rubik, system-ui, sans-serif'; const w = cx.measureText(lab).width + 16;
  if (C.cv.dataset.renderer==='three'|| b.branch || b.k === "app") b.labelBox = { x, y, half:w/2 };
  cx.globalAlpha = C.hov === b.k && C.hoverBranch === b.branch ? 1 : .92; cx.fillStyle = ON() ? '#0e1733' : '#fff'; rr(x - w / 2, y - 10, w, 20, 10); cx.fill(); cx.strokeStyle = col || sp.c; cx.lineWidth = 1.6; cx.stroke(); cx.lineWidth = 1;
  cx.fillStyle = ON() ? '#eaf1ff' : '#1d2330'; cx.textAlign = 'center'; cx.fillText(lab, x, y + 4); cx.globalAlpha = 1;
  const cr = b.owned ? null : C.crises.find(c => c.at === b.k); if (cr) { const bx = x - w / 2 - 6, by = y - 2 + Math.sin(C.t * 6) * 2; cx.fillStyle = cr.tone === 'good' ? '#1f9d6a' : '#d64545'; cx.beginPath(); cx.arc(bx, by, 9, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.font = 'bold 12px system-ui'; cx.fillText('!', bx, by + 4); }
  if (b.k === 'hq' && C.L && C.pend) { const bx = x + w / 2 + 6, by = y - 2 + Math.sin(C.t * 6) * 2; cx.fillStyle = '#d64545'; cx.beginPath(); cx.arc(bx, by, 9, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.font = 'bold 12px system-ui'; cx.fillText('!', bx, by + 4); }
}
const candy = ['#ff5275', '#ffbf32', '#36d9c2', '#a985ff', '#55baff'];
function dot(x, y, radius, color) {
  cx.fillStyle = color; cx.beginPath(); cx.arc(x, y, radius, 0, Math.PI * 2); cx.fill();
}
function box(x, y, w, h, r, color) {
  cx.fillStyle = color; rr(x, y, w, h, r); cx.fill();
}
// Нові квартали продовжують сітку міста за межами ділянок гравця.
// Кожен ряд примикає до попереднього, а п'ята клітинка продовжує дорогу.
function districtDepth(level, right) {
  return Math.floor((level + (right ? 0 : 1)) / 2);
}
function neighborhoods(items, level) {
  for (const right of [false, true]) {
    const at = (row, n) => right ? [n, -row] : [-row, n];
    for (let row = 1; row <= districtDepth(level, right); row++) {
      const last = N - row;
      const a = px(...at(row, last + 1)), b = px(...at(row - 1, last + 1));
      const edge = (height, color) => poly([a,b,[b[0],b[1]+height],[a[0],a[1]+height]],color);
      edge(ON() ? 20 : 26, ON() ? (right ? '#0f1838' : '#18234f') : (right ? '#765536' : '#96714a'));
      edge(ON() ? 2 : 6, ON() ? '#6ee7ff' : (right ? '#5f8f45' : '#78a857'));
      for (let n = row - 1; n <= last; n++) {
        const pos = at(row, n), [i,j] = pos, z = i+j;
        tile(i,j);
        if (road(i,j)) continue;
        if (n === 4 || n === last || n === row - 1) {
          items.push({z, o:{i,j,kind:n === 4 ? 1 : 0}});
        } else if (n === 6 && row === 1) {
          items.push({z, l:pos});
        } else if (!ON() && (n === 1 || n === 8 || (row === 1 && n === 3))) {
          items.push({z, h:pos});
        } else {
          const height = row === 1 ? (n === 2 ? 54 : 38) : (n === 3 ? 88 : n === 7 ? 48 : n === 6 ? 36 : 54);
          const palette = ON() ? ['#485aaa','#397f99','#645ab0'] : ['#8a8f99','#529487','#ab805a'];
          items.push({z, district:{at:pos, h:height, col:palette[(n + row + Number(right)) % 3]}});
        }
      }
    }
  }
}

// Декоративний рух незалежний від покупців, складу та продажів.
function streetLife(items) {
  for (const walking of [false,true]) {
    const count = walking ? C.progress.walkers : C.progress.cars;
    for (let k=0;k<count;k++) {
      const lane = k%4, direction = lane<2 ? 1 : -1;
      const depth = districtDepth(C.progress.level, lane % 2), length = N + depth;
      const spacing = length / Math.ceil((count-lane)/4);
      const u = (Math.floor(k/4)*spacing + lane*2.32 + .9 + C.t*(walking ? .46 : 1.16)) % length;
      const along = (direction>0 ? u-depth : N-u)-.5, across = 5 + direction*(walking ? .425 : .16);
      const [i,j] = lane%2 ? [across,along] : [along,across];
      const col = candy[k%candy.length];
      if (walking) items.push({z:i+j+.05,p:{i,j,col,hair:HR[k%HR.length],ph:k}});
      else items.push({z:i+j+.04,c:{i,j,col,flip:lane%2,direction}});
    }
  }
}
function car(c) {
  const [x,y] = px(c.i,c.j);
  cx.save(); cx.translate(x,y+TH/2); if (c.flip) cx.scale(-1,1);
  cx.transform(1,.43,0,1,0,0);
  box(-13,-10,26,10,3,c.col);
  box(-8,-16,17,9,3,c.col);
  for (const dx of [-7,1]) box(dx,-15,6,6,1,'#cdfaff');
  for (const dx of [-8,8]) { dot(dx,0,3.6,'#202139'); dot(dx,0,1.6,'#d4d9eb'); }
  dot(c.direction === -1 ? -11 : 11,-6,2,'#fff9a4'); cx.restore();
}

function van(v) { const g = geo(v.i, v.j, 12, 13); prism(g, '#f4f6fa', 0); poly([lf(g, .1, 6), lf(g, .9, 6), lf(g, .9, 8), lf(g, .1, 8)], '#2f8f83'); }
function drawP() {
  C.P.forEach(p => {
    const a = 1 - p.age; cx.globalAlpha = Math.max(0, a);
    if (p.type === 'coin') { cx.fillStyle = '#e8c93a'; cx.beginPath(); cx.ellipse(p.x, p.y, 5.5 * (.4 + .6 * Math.abs(Math.cos(p.age * 9))), 5.5, 0, 0, 7); cx.fill(); cx.strokeStyle = '#a98a00'; cx.stroke(); }
    else if (p.type === 'spark') { cx.fillStyle = p.col || '#fff'; cx.beginPath(); cx.arc(p.x, p.y, 2 * a + .5, 0, 7); cx.fill(); }
    else if (p.type === 'dust') { cx.fillStyle = '#d9d2c4'; cx.beginPath(); cx.arc(p.x, p.y, 4 + p.age * 9, 0, 7); cx.fill(); }
    else if (p.type === 'conf') { cx.fillStyle = p.col; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.age * 9 + p.x); cx.fillRect(-3, -2, 6, 4); cx.restore(); }
    else if (p.type === 'code') { cx.fillStyle = '#fff'; cx.font = 'bold 10px monospace'; cx.textAlign = 'center'; cx.fillText(p.txt, p.x, p.y); }
    cx.globalAlpha = 1;
  });
}

function warnings(S) {
  const s = S.s, out = [], rw = S.runwayWeeks();
  if (S.s.inbox.some(m => m.choices && m.chosen == null && m.until === s.week)) out.push(['Лист чекає рішення', '#d64545']);
  if (rw !== Infinity && rw < 8) out.push([`Грошей на ${Math.max(0, Math.floor(rw))} тиж.`, '#d64545']);
  if (s.founder.energy < 35) out.push(['Сили закінчуються', '#e8833a']);
  if (s.product.launched && s.product.bugs > 40) out.push(['Багато помилок', '#e8833a']);
  if (C.fmt === 'physical' && s.phys) for (const m of (s.phys.mods || [])) if (m.until >= s.week) out.push([`${m.t}: потік ×${m.traffic}`, m.traffic < 1 ? '#e8833a' : '#1f9d6a']);
  if (C.fmt === 'physical' && s.phys && s.phys.stock < 15 && S.I.kind !== 'hardware') out.push([s.phys.incoming ? 'Товар закінчується, поставка їде' : 'Товар закінчується', '#d64545']);
  if (C.plan.some(b => b.k === 'srv') && S.activeUsers() / (S.hasFlag?.('infra') ? 90000 : 9000) > .7) out.push(['Сервери перевантажені', '#d64545']);
  return out;
}
function drawWarn(S) {
  let y = 14; cx.font = '600 12px system-ui, sans-serif'; cx.textAlign = 'left';
  for (const [t, col] of warnings(S)) { const w = cx.measureText(t).width + 30; cx.fillStyle = '#fff'; rr(14, y, w, 24, 12); cx.fill(); cx.strokeStyle = col; cx.lineWidth = 2; cx.stroke(); cx.lineWidth = 1; cx.fillStyle = col; cx.beginPath(); cx.arc(27, y + 12, 5 + Math.sin(C.t * 5) * .8, 0, 7); cx.fill(); cx.fillStyle = '#1d2330'; cx.fillText(t, 38, y + 16); y += 30; }
}
// З кожним рівнем над містом з’являється нова куля.
function festivalBalloons() {
  const count = C.progress.level;
  const colors = ['#fe7762', '#ffc73a', '#41ceb1', '#ae8aff'];
  for (let i = 0; i < count; i++) {
    const t = C.reduce ? 0 : C.t;
    cx.save();
    cx.translate(40 + i * 51 + 6 * Math.sin(t * .45 + i), 68 - 28 * (i % 2) + 6 * Math.sin(t + i));
    cx.strokeStyle = '#503968';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.moveTo(-12, 13); cx.lineTo(-5, 33); cx.lineTo(5, 33); cx.lineTo(12, 13);
    cx.stroke();
    cx.fillStyle = colors[i];
    cx.beginPath(); cx.ellipse(0, 0, 21, 24, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.fillStyle = '#fff2ce';
    cx.beginPath(); cx.ellipse(0, 0, 8, 23, 0, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#c77b41';
    cx.fillRect(-6, 30, 12, 9); cx.strokeRect(-6, 30, 12, 9);
    cx.restore();
  }
}

let renderer3D, loading3D, cameraTools;
const views = new WeakMap(),
  controls = new WeakMap();
function cityView() {
  if (!views.has(C.S)) views.set(C.S, {});
  return (views.get(C.S)[C.fmt] ??= cameraTools.defaultView());
}
function cameraChanged() {
  C.hov = null;
  C.tipEl.hidden = true;
  requestDraw();
}
function loadCity3D() {
  if (!window.WebGL2RenderingContext) {
    C.noGL = true;
    return;
  }
  if (loading3D || C.noGL) return;
  loading3D = import('./city3d.js')
    .then((module) => {
      cameraTools = module;
      if (C.mode === 'flat') {
        loading3D = null;
        return;
      }
      renderer3D = module.createCity3D(C.mode === 'eco');
      if (!renderer3D) disable3D();
      requestDraw();
    })
    .catch(disable3D);
}
function disable3D() {
  C.noGL = true;
  renderer3D = null;
  const select = C.cv?.parentElement?.querySelector('.city-quality');
  if (select) select.hidden = true;
  requestDraw();
}
function renderThreeCity(nf) {
  const night = !ON() && nf > 0.35;
  if (C.scene?.night !== night) {
    const blocks = C.plan.map((b) => {
      const [i, j] = position(b);
      return { i, j, k: b.k, col: b.col || SP(b.k).c, h: b.h, build: b.build, owned: b.owned };
    });
    for (const b of C.build)
      blocks.push({ i: b.i, j: b.j, k: b.t, h: bHeight(b), col: BCOL[b.t] || '#e88048' });
    const data = {
      online: ON(),
      eco: C.mode === 'eco',
      level: C.progress.level,
      night,
      blocks,
      pond: POND,
      houses: HOUSES.map((a) => a.join(',')),
      lamps: LAMPS.map((a) => a.join(',')),
    };
    data.key = JSON.stringify(data);
    C.scene = data;
  }
  const data = C.scene,
    blocks = data.blocks;
  const moving = [];
  streetLife(moving);
  const actors = moving.map(({ p, c }) => c || { ...p, person: true });
  for (const p of [...C.people, ...C.leave]) actors.push({ ...p, person: true });
  if (!ON()) actors.push(...C.cars);
  for (const p of C.pk) actors.push({ ...p, packet: ON() });
  if (!controls.has(C.cv)) controls.set(C.cv, cameraTools.bindCamera(C.cv, cityView, cameraChanged));
  controls.get(C.cv)();
  C.projection = renderer3D(cx, data, actors, C.t, cityView());
  if (C.cv.dataset.renderer !== 'three') C.cv.dataset.renderer = 'three';
  const labels = [];
  for (const [index, b] of C.plan.entries()) {
    delete b.labelBox;
    const [i, j] = position(b);
    const [x, roof] = C.projection.project(i, j, C.projection.heightOf(blocks[index]));
    if (x < 0 || x > W || roof > H + 38 || roof < -40) continue;
    let y = Math.max(16, roof - (b.k === 'app' && ON() ? 52 : 43));
    cx.font = '700 13px Rubik, system-ui, sans-serif';
    const text = b.k === 'rival' ? b.lab : b.branch ? 'Магазин №' + b.branch : b.lab || SP(b.k).n;
    const half = Math.min(100, cx.measureText(text).width / 2 + 16);
    const anchor = clamp(x, half, W - half),
      preferred = y;
    const occupied = () =>
      labels.some((l) => Math.abs(l.x - anchor) < half + l.half && Math.abs(y - l.y) < 22);
    while (y >= 13 && occupied()) y -= 23;
    if (y < 13) {
      y = preferred;
      while (occupied()) y += 23;
    }
    labels.push({ x: anchor, y, half });
    if (y !== preferred || x !== anchor) {
      cx.strokeStyle = ON() ? '#b2caff' : '#534673';
      cx.beginPath();
      cx.moveTo(x, roof);
      cx.lineTo(anchor, y);
      cx.stroke();
    }
    if (C.hov === b.k && C.hoverBranch === b.branch) {
      cx.save();
      cx.lineWidth = 3;
      poly(
        [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ].map(([a, b]) => C.projection.project(i + a, j + b)),
        null,
        '#fff',
      );
      cx.restore();
    }
    label(b, anchor, y, b.col || SP(b.k).c);
  }
}

function draw() {
  const cv = C.cv; if (!cv || !cv.isConnected) return;
  cx = cv.getContext('2d'); cx.setTransform(cv.width/W,0,0,cv.height/H,0,0); const nf = ON() ? .95 : nfOf(C.hour), dk = ON() ? 0 : dusk(C.hour), plan = C.plan, S = C.S;
  C.pend = S.s.inbox.some(m => m.choices && m.chosen == null && m.until === S.s.week); C.crises = activeCrises(S); C.mood = cityMood(S);
  sky(nf, dk);
  const { level } = C.progress;
  festivalBalloons();
  cx.save(); cx.translate(0, C.reduce ? 0 : Math.sin(C.t * .8) * 3.5);
  cx.fillStyle = 'rgba(0,0,0,.09)'; cx.beginPath(); cx.ellipse(OX, OY + N * TH + SLAB + 120, 330, 20, 0, 0, 7); cx.fill();
  let rendered=false;
  if (renderer3D && C.mode!=='flat' && !C.tool && !C.heat) {
    try { renderThreeCity(nf); rendered=true; }
    catch (e) { console.warn('3D недоступне, повертаємося до 2D',e); disable3D(); }
  }
  if(!rendered) {
    cv.dataset.renderer='canvas'; C.projection=null;
    for (const b of plan) delete b.labelBox;
    drawFlatCity(nf,plan);
  }
  drawP(); cx.restore();

  if (!ON()) { cx.globalCompositeOperation = 'multiply'; cx.fillStyle = mix(mix('#ffffff', '#ffd2ad', dk * .9), '#8d91a3', nf); cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'source-over'; }
  if (C.mood === 'bad') {
    cx.fillStyle = 'rgba(40,45,70,.22)'; cx.fillRect(0, 0, W, H);
    cx.strokeStyle = 'rgba(200,215,255,.55)'; cx.lineWidth = 1.2; cx.beginPath();
    for (let k = 0; k < 90; k++) { const x = (rnd(k, 3) * W + C.t * 40) % W, y = (rnd(k, 4) * H + C.t * 420 * (.6 + rnd(k, 5) * .6)) % H; cx.moveTo(x, y); cx.lineTo(x - 4, y + 12); } cx.stroke(); cx.lineWidth = 1;
    const v = cx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .85); v.addColorStop(0, 'rgba(214,69,69,0)'); v.addColorStop(1, `rgba(214,69,69,${.18 + .08 * Math.sin(C.t * 4)})`); cx.fillStyle = v; cx.fillRect(0, 0, W, H);
  } else if (C.mood === 'good') { const g = cx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,230,150,.22)'); g.addColorStop(1, 'rgba(255,230,150,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); }
  if (C.flash > 0) { cx.fillStyle = `rgba(255,255,255,${C.flash * .35})`; cx.fillRect(0, 0, W, H); C.flash = Math.max(0, C.flash - .03); }
  if (nf > .05 && C.mode==='detail') {
    cx.save(); cx.translate(0, C.reduce ? 0 : Math.sin(C.t * .8) * 3.5); cx.globalCompositeOperation = 'lighter';
    LAMPS.forEach(l => { const [x, y] = rendered ? C.projection.project(...l,.55) : px(l[0], l[1]), gr = cx.createRadialGradient(x + 6, y + TH / 2 - 26, 2, x + 6, y + TH / 2 - 10, 64); gr.addColorStop(0, `rgba(${ON() ? '110,200,255' : '255,214,120'},${.55 * nf})`); gr.addColorStop(1, `rgba(${ON() ? '110,200,255' : '255,214,120'},0)`); cx.fillStyle = gr; cx.beginPath(); cx.arc(x + 6, y + TH / 2 - 10, 64, 0, 7); cx.fill(); });
    plan.forEach(b => { const [x, y] = rendered ? C.projection.project(...position(b),b.h/103) : px(...position(b)), gr = cx.createRadialGradient(x, y + TH / 2 - b.h * .5, 4, x, y + TH / 2 - b.h * .5, 70); gr.addColorStop(0, `rgba(${ON() ? '110,160,255' : '255,205,110'},${.32 * nf})`); gr.addColorStop(1, `rgba(${ON() ? '110,160,255' : '255,205,110'},0)`); cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y + TH / 2 - b.h * .5, 70, 0, 7); cx.fill(); });
    cx.restore(); cx.globalCompositeOperation = 'source-over';
  }
  drawWarn(S);
}
function drawFlatCity(nf,plan){
  const level=C.progress.level;
  const items = [];
  neighborhoods(items, level);
  island(nf);
  for (let s = 0; s < 2 * N - 1; s++) for (let i = 0; i < N; i++) { const j = s - i; if (j < 0 || j >= N) continue; const [x, y] = px(i, j); tile(i, j, x, y); }
  if (C.fmt !== 'physical') C.pk.forEach(p => { p.tr.forEach((q, k) => { const [x, y] = px(q[0], q[1]); cx.globalAlpha = (k + 1) / p.tr.length * .5; cx.fillStyle = '#6ee7ff'; cx.beginPath(); cx.arc(x, y + TH / 2, 2.8, 0, 7); cx.fill(); }); cx.globalAlpha = 1; const [x, y] = px(p.i, p.j); cx.save(); cx.shadowColor = '#6ee7ff'; cx.shadowBlur = 12; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y + TH / 2, 4.6, 0, 7); cx.fill(); cx.restore(); cx.fillStyle = '#6ee7ff'; cx.beginPath(); cx.arc(x, y + TH / 2, 3.2, 0, 7); cx.fill(); });
  if (!ON() && (C.tool || C.heat)) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (isRoad(i, j) || POND.includes(i + ',' + j) || HOUSES.some(h => h[0] === i && h[1] === j)) continue; poly(dia(i, j), `rgba(255,120,20,${(demandAt(i, j) * .55).toFixed(2)})`); }
  const bAt = new Set(C.build.map(x => x.i + ',' + x.j));
  if (C.fmt === 'physical') { C.cars.forEach(c => items.push({ z: c.i + c.j + .04, c })); C.pk.forEach(p => items.push({ z: p.i + p.j + .045, v: p })); } plan.forEach(b => items.push({ z: depth(b), b })); C.people.forEach(p => items.push({ z: p.i + p.j + .05, p })); C.leave.forEach(p => items.push({ z: p.i + p.j + .05, p })); TREES.forEach(o => { if (!bAt.has(o.i + ',' + o.j) && !plan.some(b=>b.at && b.at[0]===o.i && b.at[1]===o.j)) items.push({ z: o.i + o.j + .02, o }); }); C.build.forEach(x => items.push({ z: x.i + x.j + .015, x })); if (!ON()) HOUSES.forEach(h => { if (!plan.some(b => b.at && b.at[0] === h[0] && b.at[1] === h[1])) items.push({ z: h[0] + h[1] + .01, h }); }); LAMPS.forEach(l => items.push({ z: l[0] + l[1] + .03, l }));
  streetLife(items);
  items.sort((a, b) => a.z - b.z);
  items.forEach(it => { if (it.district) building(it.district, 1, nf); else if (it.c) car(it.c); else if (it.v) van(it.v); else if (it.b) { const t0 = tween.get(buildingId(it.b)) ?? -99; building(it.b, C.reduce || !C.sp ? 1 : clamp((C.t - t0) / 2.6, 0, 1), nf); } else if (it.p) person(it.p); else if (it.o) tree(it.o, nf); else if (it.h) house(it.h, nf); else if (it.x) bItem(it.x, nf); else lamp(it.l, nf); });
  if (!ON() && C.tool && C.ht) { const [i, j] = C.ht, ok = !C.htWhy; poly(dia(i, j), ok ? 'rgba(60,200,120,.42)' : 'rgba(220,70,70,.42)', ok ? '#1f9d6a' : '#d64545'); if (ok) bItem({ t: C.tool, i, j, lvl: 1, id: 0 }, nf, true); }

}

const PCOL = ['#3d5afe', '#e8833a', '#1f9d6a', '#c0508f', '#6a5acd', '#2aa3b8'], HR = ['#2b2118', '#5a3a22', '#c9a24a', '#1d2330'];
function spawnLeave() {
  const rivals = C.plan.filter(b=>b.k==='rival' && !b.owned && b.strength>0);
  if (!rivals.length) return;
  const [x,y] = position(rivals[Math.floor(Math.random()*rivals.length)]);
  const path = [[5,5]];
  for (let i=5;i!==x;) path.push([i+=Math.sign(x-i),5]);
  for (let j=5;j!==y;) path.push([x,j+=Math.sign(y-j)]);
  C.leave.push({ path, k: 0, t: 0, i: 5, j: 5, col: '#8d94a3', hair: '#444', ph: Math.random() * 6, spd: 1.2 + Math.random() * .3 });
}
function spawn() {
  const S = C.S, last = S.s.last, vis = Object.entries(last?.visits || {}).filter(([k, v]) => CHC[k] && v > 0), tot = vis.reduce((a, [, v]) => a + v, 0);
  let col = PCOL[Math.floor(Math.random() * PCOL.length)]; if (tot) { let r = Math.random() * tot; for (const [k, v] of vis) { r -= v; if (r <= 0) { col = CHC[k]; break; } } }
  const ends = [[0, 5], [9, 5], [5, 0], [5, 9]], e = ends[Math.floor(Math.random() * 4)], path = [];
  if (e[0] === 0) for (let i = 0; i <= 5; i++) path.push([i, 5]); else if (e[0] === 9) for (let i = 9; i >= 5; i--) path.push([i, 5]); else if (e[1] === 0) for (let j = 0; j <= 5; j++) path.push([5, j]); else for (let j = 9; j >= 5; j--) path.push([5, j]);
  path.push([4, 5]); path.push([4, 4]);
  C.people.push({ path, k: 0, t: 0, i: path[0][0], j: path[0][1], col, hair: HR[Math.floor(Math.random() * 4)], ph: Math.random() * 6, spd: 1.3 + Math.random() * .5 });
}
function mv(p, d, sp) { p.t += d * sp; while (p.t >= 1 && p.k < p.path.length - 1) { p.t -= 1; p.k++; } if (p.k < p.path.length - 1) { const a = p.path[p.k], b = p.path[p.k + 1]; p.i = a[0] + (b[0] - a[0]) * p.t; p.j = a[1] + (b[1] - a[1]) * p.t; } }
function stepCars(d) {
  C.carAcc += d * (C.hour >= 7 && C.hour <= 22 ? .9 : .2);
  while (C.carAcc >= 1 && C.cars.length < 14) { C.carAcc--; const ax = Math.random() < .5, dir = Math.random() < .5 ? 1 : -1; C.cars.push({ ax, dir, pos: dir > 0 ? -.5 : N + .5, i: 0, j: 0, col: ['#e8833a', '#3d5afe', '#1f9d6a', '#c0508f', '#f7b955', '#6a5acd'][Math.floor(Math.random() * 6)] }); } C.carAcc = Math.min(C.carAcc, 1);
  C.cars.forEach(c => { c.pos += c.dir * d * 2.6; const off = c.dir > 0 ? .17 : -.17; if (c.ax) { c.i = 5 + off; c.j = c.pos; } else { c.j = 5 + off; c.i = c.pos; } });
  C.cars = C.cars.filter(c => c.pos > -1 && c.pos < N + 1);
}
function step(d) {
  if (C.fmt === 'physical') stepCars(d);
  const S = C.S, hist = S.s.history.at(-1), launched = !!S.s.product.launched, hasSrv = C.plan.some(b => b.k === 'srv');
  C.t += d;
  const vt = Object.values(S.s.last?.visits || {}).reduce((a, b) => a + (b || 0), 0);
  C.acc += d * (launched ? clamp(.25 + vt / 120, .25, 2.4) : 0); while (C.acc >= 1 && C.people.length < 40) { C.acc--; spawn(); } C.acc = Math.min(C.acc, 1);
  const ph = C.fmt === 'physical', incoming = ph && (S.s.phys?.incoming || 0) > 0;
  C.pkAcc += d * (ph ? (incoming ? .5 : .06) : hasSrv ? 1.1 : 0); while (C.pkAcc >= 1) { C.pkAcc--; C.pk.push(ph ? { path: [[9, 5], [8, 5], [7, 5], [6, 5], [5, 5], [4, 5], [4, 4]], k: 0, t: 0, i: 9, j: 5, tr: [] } : { path: [[7, 3], [7, 4], [7, 5], [6, 5], [5, 5], [4, 5], [4, 4]], k: 0, t: 0, i: 7, j: 3, tr: [] }); }
  const rs = Math.min(1, C.plan.reduce((n,b)=>n+(b.strength || 0),0));
  C.leaveAcc += d * rs * .5; while (C.leaveAcc >= 1 && C.leave.length < 8) { C.leaveAcc--; spawnLeave(); } C.leaveAcc = Math.min(C.leaveAcc, 1);
  C.leave.forEach(p => mv(p, d, p.spd)); C.leave = C.leave.filter(p => p.k < p.path.length - 1);
  C.people.forEach(p => mv(p, d, p.spd));
  C.people = C.people.filter(p => { if (p.k >= p.path.length - 1) { if ((hist?.rev || 0) > 0) { const [x, y] = C.projection ? C.projection.project(4,4) : px(4, 4); pt({ type: 'coin', x, y: y - 60, vy: -34, ttl: 1.2 }); for (let q = 0; q < 4; q++) pt({ type: 'spark', x, y: y - 20, vx: (Math.random() - .5) * 50, vy: -20 - Math.random() * 30, g: 60, ttl: .8, col: '#9fb2ff' }); } return false; } return true; });
  C.pk.forEach(p => { p.tr.push([p.i, p.j]); if (p.tr.length > 7) p.tr.shift(); mv(p, d, 3.2); }); C.pk = C.pk.filter(p => p.k < p.path.length - 1);
  C.P.forEach(p => { p.age += d / (p.ttl || 1.5); p.x += (p.vx || 0) * d; p.y += (p.vy || 0) * d; if (p.g) p.vy += p.g * d; }); C.P = C.P.filter(p => p.age < 1);
}
function frame(now) {
  C.raf = 0;
  if (!C.cv?.isConnected || !C.visible || document.hidden) return;
  const running = C.L.run !== 'pause';
  const budget = frameBudget(
    C.mode,
    running,
    C.reduce,
    C.L.panel || C.tool || C.heat || !renderer3D,
    strained,
  );
  const elapsed = now - C.last;
  if (!C.dirty && !budget) return;
  if (!C.dirty && elapsed + 1 < budget) {
    C.raf = requestAnimationFrame(frame);
    return;
  }
  const animate = budget && elapsed + 1 >= budget;
  if (!C.dirty && animate && preference === 'auto') {
    // Враховуємо тільки послідовні запізнення активної анімації.
    misses = elapsed > budget * 1.7 ? misses + 1 : 0;
    if (misses >= 6) {
      if (C.mode === 'detail') {
        slow = true;
        applyGraphics();
      } else strained = true;
      misses = 0;
    }
  }
  C.dirty = false;
  if (animate) {
    const dt = Math.min(0.25, elapsed / 1000);
    C.last = now;
    C.sp = C.L.kind === 'play' ? 1 : 3;
    const dh = C.target - C.hour;
    C.hour += Math.sign(dh) * Math.min(Math.abs(dh), dt * 6);
    step(dt * C.sp);
  } else if (!budget) {
    C.sp = 0;
    C.hour = C.target;
    C.last = now;
    C.flash = 0;
  }
  draw();
  if (budget && !C.raf) C.raf = requestAnimationFrame(frame);
}

// наведення: яка будівля під курсором
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
function onMove(e) {
  const oldHit=C.hov, oldBranch=C.hoverBranch, oldTile=C.ht;
  C.mx = e.clientX; C.my = e.clientY;
  const r = C.cv.getBoundingClientRect(), k = W / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k - (C.reduce ? 0 : Math.sin(C.t * .8) * 3.5);
  if (C.tool && !ON()) {
    const gi = ((y - OY) / (TH / 2) + (x - OX) / (TW / 2)) / 2, gj = ((y - OY) / (TH / 2) - (x - OX) / (TW / 2)) / 2, i = Math.floor(gi), j = Math.floor(gj);
    C.ht = i >= 0 && j >= 0 && i < N && j < N ? [i, j] : null; C.htWhy = C.ht ? tileWhy(C.S, i, j) : 'Поза картою.'; C.hov = null; C.cv.style.cursor = C.ht ? (C.htWhy ? 'not-allowed' : 'copy') : '';
    const tip = C.tipEl; if (tip) { if (C.ht) { tip.hidden = false; tip.style.left = Math.min(e.clientX - r.left + 16, r.width - 230) + 'px'; tip.style.top = (C.cv.offsetTop + e.clientY - r.top + 16) + 'px'; tip.innerHTML = C.htWhy ? `<b>Тут не можна</b>${esc(C.htWhy)}` : `<b>${esc(BUILD[C.tool].t)}</b>Ціна ${Math.round(buildCost(C.S, C.tool)).toLocaleString('uk')} ₴. Попит тут ${Math.round(demandAt(i, j) * 100)}%.`; } else tip.hidden = true; }
    if (oldTile?.[0]!==C.ht?.[0] || oldTile?.[1]!==C.ht?.[1]) requestDraw(); return;
  }
  let hit = null; C.hoverBranch = null;
  for (const b of C.plan) {
    const box = b.labelBox;
    if (box && Math.abs(x-box.x)<=box.half && Math.abs(y-box.y)<=10) {
      hit = b.k; C.hoverBranch = b.branch;
    }
  }
  if (C.projection) {
    const index = hit ? -1 : C.projection.pick(x,y);
    if(index>=0){
      const b=C.plan[index];
      if(b){hit=b.k; C.hoverBranch=b.branch;}
      else hit='b:'+C.build[index-C.plan.length].id;
    }
  } else {
  [...C.build].sort((a, b) => b.i + b.j - a.i - a.j).forEach(b => { if (hit) return; const g = geo(b.i, b.j, b.t==='ad'?54:bHeight(b)+4, b.t === 'ad' ? 1.5 : 5); if (inPoly([g.L, [g.L[0], g.L[1] - g.H], [g.T[0], g.T[1] - g.H], [g.R[0], g.R[1] - g.H], g.R, g.B], x, y)) hit = 'b:' + b.id; });
  if (!hit) [...C.plan].sort((a, b) => depth(b) - depth(a)).forEach(b => { if (hit) return; const at = position(b), g = geo(at[0], at[1], b.h * (b.build && C.cv.dataset.renderer==='three' ? .59 : 1) + 4, 4.5); if (inPoly([g.L, [g.L[0], g.L[1] - g.H], [g.T[0], g.T[1] - g.H], [g.R[0], g.R[1] - g.H], g.R, g.B], x, y)) { hit = b.k; C.hoverBranch = b.branch; } });
  }
  C.hov = hit; C.cv.style.cursor = hit ? 'pointer' : '';
  const tip = C.tipEl; if (!tip) return;
  if (hit) { tip.hidden = false; tip.style.left = Math.min(e.clientX - r.left + 16, r.width - 230) + 'px'; tip.style.top = (C.cv.offsetTop + e.clientY - r.top + 16) + 'px'; const bx = hit.startsWith('b:') && C.build.find(q => 'b:' + q.id === hit); tip.innerHTML = bx ? `<b>${esc(BUILD[bx.t].t)}, рівень ${bx.lvl}</b>${esc(buildInfo(C.S, bx))}` : `<b>${esc(hit === 'rival' ? C.plan.find(b=>b.k===hit && b.branch===C.hoverBranch).lab : SP(hit).n + (C.hoverBranch ? ' №'+C.hoverBranch : ''))}</b>${esc(hit === 'rival' ? (C.S.ownsRival(C.hoverBranch) ? 'Ваша компанія · +6% до потоку' : 'Переглянути ціну викупу') : SP(hit).d)}`; } else tip.hidden = true;
  if(oldHit!==hit || oldBranch!==C.hoverBranch) requestDraw();
}
