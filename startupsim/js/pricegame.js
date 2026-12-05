// Симулятор стартапу · міні-гра «Ціна»: покупці підходять до полиці, дивляться на цінник і купують або йдуть.
// Скільки готовий платити кожен покупець, береться з того самого розподілу, що й в інтерв'ю з клієнтами (див. sim.js),
// тож гра не вигадує нових правил, а показує попит наочно. Логіка нижче без DOM, малювання внизу.
import { modal, esc } from './ui.js';
import { money } from './sim.js';

export const SIGMA = .35;   // розкид «готовий платити» між людьми, як в інтерв'ю
export const N_DAY = 24;    // покупців за пробний день
export const TESTS_PER_WEEK = 3;

const norm = rnd => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
// список «скільки готовий платити» для n покупців
export const makeCustomers = (ref, n = N_DAY, rnd = Math.random) => Array.from({ length: n }, () => Math.max(1, Math.round(ref * Math.exp(norm(rnd) * SIGMA))));
// один день: купує той, кому ціна не більша за його межу
export function runDay(wtps, price, cost = 0) {
  const buyers = wtps.map(w => w >= price), sold = buyers.filter(Boolean).length;
  return { buyers, sold, left: wtps.length - sold, revenue: sold * price, profit: sold * (price - cost) };
}
// ціна, що дає найбільший прибуток саме для цих покупців
export function bestPrice(wtps, cost = 0, max = 0, step = 10) {
  const hi = max || Math.max(...wtps), lo = Math.max(0, Math.floor(cost / step) * step); let best = { price: lo, profit: -Infinity };
  for (let p = lo; p <= hi; p += step) { const r = runDay(wtps, p, cost); if (r.profit > best.profit) best = { price: p, profit: r.profit }; }
  return best;
}
// частка покупців, що купить за цієї ціни, у теорії (для підказки без випадковості)
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
export const shareAt = (ref, price) => price <= 0 ? 1 : .5 * (1 - erf(Math.log(price / ref) / SIGMA / Math.SQRT2));
export const histogram = (wtps, max, bins = 8) => { const h = Array(bins).fill(0), w = max / bins; for (const v of wtps) h[Math.min(bins - 1, Math.floor(v / w))]++; return h; };

/* ── скільки пробних днів лишилось цього тижня ── */
export function testsLeft(S) { const f = S.s.flags; if (f.ptw !== S.s.week) return TESTS_PER_WEEK; return Math.max(0, TESTS_PER_WEEK - (f.ptn || 0)); }
function useTest(S) { const f = S.s.flags; if (f.ptw !== S.s.week) { f.ptw = S.s.week; f.ptn = 0; } f.ptn = (f.ptn || 0) + 1; }

/* ── вікно гри ── */
const COLS = ['#5a8dee', '#e86aa5', '#16a07a', '#f5b73a', '#8f6bd6', '#e8833a'];
export function openPriceGame(C, k) {
  const S = C.S, G = S.seg(k), s = S.s, hw = S.I.kind === 'hardware', m = S.modelOf(k);
  if (m === 'free') { C.toast('Для безкоштовного продукту ціну перевіряти нема що.', 'bad'); return; }
  const ref = hw ? G.wtp / (G.units || 1) : G.wtp, cost = hw ? s.unitCost : 0, max = Math.max(20, Math.round(ref * 2.5 / 10) * 10), step = max > 5000 ? 100 : 10, unit = hw ? '/шт' : '/міс';
  let price = Math.min(max, Math.max(0, s.price[k])), running = false, raf = 0, custs = [], wtps = [], res = null;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = () => `<svg viewBox="0 0 640 250" class="prpg-svg" role="img" aria-label="Магазин: покупці підходять до полиці з цінником">
    <rect width="640" height="250" fill="#f6eedb"/><rect y="168" width="640" height="82" fill="#d9c9a2"/><rect y="164" width="640" height="6" fill="#b79f6d"/>
    <rect x="0" y="70" width="18" height="110" fill="#c6b794"/>
    <g transform="translate(470,34)"><rect width="150" height="140" rx="6" fill="#a2693f" stroke="#1c1c1c" stroke-width="2.5"/>${[0, 1, 2].map(r => `<rect x="8" y="${42 + r * 40}" width="134" height="6" fill="#7a4d2a"/>${[0, 1, 2, 3].map(c => `<rect x="${14 + c * 33}" y="${14 + r * 40}" width="22" height="28" rx="3" fill="${['#e86aa5', '#5a8dee', '#f5b73a'][r]}" stroke="#1c1c1c" stroke-width="1.5"/>`).join('')}`).join('')}</g>
    <g transform="translate(486,0)"><rect width="118" height="30" rx="8" fill="#fff" stroke="#1c1c1c" stroke-width="2.5"/><text id="pg-tag" x="59" y="21" text-anchor="middle" font-size="16" font-weight="800" fill="#1c1c1c">${esc(money(price))}</text></g>
    <g id="pg-c"></g></svg>`;
  const sliderMax = max, bins = 8;
  const histo = () => { const h = histogram(wtps, max, bins), mx = Math.max(1, ...h), w = max / bins;
    return `<div class="prpg-h" role="img" aria-label="Скільком покупцям яка ціна була б прийнятною">${h.map((c, i) => { const lo = i * w, on = lo + w / 2 >= price; return `<div class="prpg-b"><i style="height:${Math.round(c / mx * 100)}%;background:${on ? 'var(--acc)' : '#94a3b8'}"></i><small>${Math.round(lo)}</small></div>`; }).join('')}</div><p class="note muted">Синє: покупці, яким ціна підходить. Сіре: ті, для кого вона завелика. Підписи під стовпчиками це ціна.</p>`; };
  const resultsHtml = () => { if (!res) return `<p class="muted">Поставте ціну на цінник і відкрийте день. Покупці самі вирішують, чи їм не дорого.</p>`;
    const best = bestPrice(wtps, cost, max, step), gain = best.profit - res.profit;
    return `<div class="prpg-k"><div class="chip-k"><small>Купили</small><b>${res.sold} з ${res.sold + res.left}</b></div><div class="chip-k"><small>${cost ? 'Прибуток' : 'Виручка'}</small><b>${money(cost ? res.profit : res.revenue)}</b></div></div>
      <p class="prpg-tip">${best.price === price || gain <= 0 ? `Для цих покупців ця ціна вже найвигідніша. Спробуйте ще день: вибірка щоразу інша.` : `Для цих покупців найвигідніша була б ціна близько <b>${money(best.price)}</b>${gain > 0 ? ` (було б на ${money(Math.round(gain))} більше)` : ''}. ${best.price < price ? 'Ви продали замало: ціна відлякала частину людей.' : 'Ви продали достатньо, але недоотримали: ціну можна було підняти.'}`}</p>${histo()}`; };
  const body = () => `<div class="prg"><div class="prpg-l">${scene()}<div id="pg-res" aria-live="polite">${resultsHtml()}</div></div><div class="prpg-r">
    <p class="muted sm">Покупці з сегмента «${esc(G.short)}». ${cost ? `Одна штука коштує вам ${money(cost)}.` : 'Витрати на одного клієнта не враховано.'}</p>
    <label class="prpg-lab" for="pg-p">Ціна: <b id="pg-pv">${esc(money(price))}${unit}</b></label>
    <input id="pg-p" type="range" min="0" max="${sliderMax}" step="${step}" value="${price}" aria-label="Ціна ${esc(G.short)}">
    <div class="row gap wrap"><button class="btn primary" id="pg-go">Відкрити день</button><button class="btn" id="pg-skip" hidden>Показати одразу</button></div>
    <p class="sm muted" id="pg-left">Пробних днів цього тижня: <b>${testsLeft(S)}</b> з ${TESTS_PER_WEEK}. Кожен пробний день забирає час, тож ліміт як у справжньому магазині.</p>
    <div class="row gap wrap"><button class="btn primary" id="pg-apply" ${res ? '' : 'hidden'}>Застосувати ціну ${esc(money(price))}${unit} у грі</button></div></div></div>`;
  const draw = () => { const g = document.getElementById('pg-c'); if (!g) return; g.innerHTML = custs.map(c => { const col = c.st === 'buy' ? '#16803c' : c.st === 'no' ? '#c0392b' : '#1c1c1c';
    return `<g transform="translate(${c.x.toFixed(1)},${c.y.toFixed(1)})"><ellipse cy="38" rx="14" ry="4" fill="rgba(0,0,0,.2)"/><rect x="-7" y="20" width="5.5" height="16" rx="2.5" fill="#2d3552" transform="rotate(${(Math.sin(c.x / 9) * 14).toFixed(1)} -4 20)"/><rect x="1.5" y="20" width="5.5" height="16" rx="2.5" fill="#2d3552" transform="rotate(${(-Math.sin(c.x / 9) * 14).toFixed(1)} 4 20)"/><rect x="-10" y="-3" width="20" height="26" rx="9" fill="${c.col}" stroke="#1c1c1c" stroke-width="1.6"/><circle cy="-13" r="9" fill="#f1c9a5" stroke="#1c1c1c" stroke-width="1.6"/>${c.say ? `<g transform="translate(0,-38)"><rect x="-30" y="-12" width="60" height="22" rx="10" fill="#fff" stroke="${col}" stroke-width="2"/><text y="4" text-anchor="middle" font-size="12" font-weight="800" fill="${col}">${c.say}</text></g>` : ''}</g>`; }).join(''); };
  return modal({ title: `Ціна для «${G.short}»: перевірка на покупцях`, wide: true, cls: 'pgm', html: body(), onOpen: api => {
    const $ = s => api.el.querySelector(s), setPrice = v => { price = +v; $('#pg-pv').textContent = money(price) + unit; const t = $('#pg-tag'); if (t) t.textContent = money(price); const a = $('#pg-apply'); if (a) a.textContent = `Застосувати ціну ${money(price)}${unit} у грі`; };
    const finish = () => { cancelAnimationFrame(raf); running = false; custs = []; draw(); res = runDay(wtps, price, cost); $('#pg-res').innerHTML = resultsHtml(); $('#pg-apply').hidden = false; $('#pg-go').disabled = false; $('#pg-p').disabled = false; $('#pg-skip').hidden = true; $('#pg-left').innerHTML = `Пробних днів цього тижня: <b>${testsLeft(S)}</b> з ${TESTS_PER_WEEK}. Кожен пробний день забирає час, тож ліміт як у справжньому магазині.`; };
    $('#pg-p').addEventListener('input', e => { setPrice(e.target.value); if (res) { res = null; $('#pg-res').innerHTML = resultsHtml(); $('#pg-apply').hidden = true; } });
    $('#pg-go').addEventListener('click', () => {
      if (running) return; if (!testsLeft(S)) { C.toast('Цього тижня пробних днів більше немає. Спробуйте наступного.', 'bad'); return; }
      useTest(S); C.save?.(); wtps = makeCustomers(ref); res = null; $('#pg-res').innerHTML = ''; $('#pg-apply').hidden = true;
      if (reduce) return finish();
      running = true; $('#pg-go').disabled = true; $('#pg-p').disabled = true; $('#pg-skip').hidden = false; custs = []; let spawned = 0, last = performance.now(), acc = 0;
      const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; acc += dt;
        while (acc >= .26 && spawned < wtps.length) { acc -= .26; custs.push({ x: 24, y: 96 + Math.random() * 56, w: wtps[spawned], st: 'walk', say: '', col: COLS[spawned % COLS.length], t: 0 }); spawned++; }
        for (const c of custs) { if (c.st === 'walk') { c.x += dt * 150; if (c.x >= 440) { c.st = c.w >= price ? 'buy' : 'no'; c.say = c.st === 'buy' ? 'Беру' : 'Дорого'; c.t = 0; } } else { c.t += dt; if (c.t > .8) c.x += (c.st === 'buy' ? dt * 150 : -dt * 160); } }
        custs = custs.filter(c => c.x > 10 && c.x < 625); draw();
        if (spawned >= wtps.length && !custs.length) return finish(); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    });
    $('#pg-skip').addEventListener('click', finish);
    $('#pg-apply').addEventListener('click', () => { s.price[k] = price; C.save?.(); C.toast(`Ціну для «${G.short}» змінено на ${money(price)}${unit}`, 'good'); api.close(); C.render(); });
  }, onClose: () => cancelAnimationFrame(raf) });
}
