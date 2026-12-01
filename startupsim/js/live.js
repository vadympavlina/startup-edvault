// Симулятор стартапу · «Живе місто»: головна в режимі симуляції. Час іде: компанія працює, клієнти приходять різними
// каналами, день змінюється вечором. Картинку міста малює city.js. Тут лише розмітка (без DOM), таймери й перемотування живуть в app.js.
import { esc } from './ui.js';
import { icon } from './icons.js';
import { money, num, sum } from './sim.js';
import { cityMarkup, paintCity } from './city.js';
import { buildingPanel } from './bpanel.js';
import { missionsCard } from './missions.js';

export const TICKS = 14;   // півдня на тиждень: ранок і вечір кожного з семи днів
const DAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота', 'Неділя'];

export const liveState = ui => (ui.live ||= { run: 'pause', kind: '', panel: '', tick: 0, left: 0, reps: [], note: '', noteGo: '', lowAt: -99, tiredAt: -99 });
export const dayName = tick => DAYS[Math.min(6, Math.floor(tick / 2))];
export const clockText = tick => (tick % 2 ? '18:00' : '09:00');
export const isNight = tick => tick % 2 === 1;
// проста оцінка: скільки грошей буде за N тижнів, якщо все лишиться як останнім часом
export function forecast(S, weeks) { const h = S.s.history.slice(-4); const net = h.length ? sum(h.map(x => x.rev - x.cost)) / h.length : 0; return { cash: Math.round(S.s.cash + net * weeks), net: Math.round(net) }; }
export const pendingLetters = S => S.s.inbox.filter(m => m.choices && m.chosen == null && m.until === S.s.week);

// сцена: ізометричне місто компанії (див. city.js)
export const liveScene = S => cityMarkup(S);

const feedItem = (i, bg, t, d) => `<li class="lv-ev"><span class="lv-ic" style="background:${bg}">${icon(i, 16)}</span><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</span></li>`;
function feed(S) {
  const s = S.s, L = s.last, out = [];
  for (const m of pendingLetters(S)) out.push(feedItem('mail', '#ffcfd6', `Лист чекає рішення: ${m.title}`, 'Час зупиниться, поки ви не відповісте'));
  if (L) {
    if (L.money?.revenue > 0) out.push(feedItem('coins', '#bff0d3', `Виручка за тиждень: ${money(L.money.revenue)}`, L.rec?.newPaid ? `Нових платних клієнтів: ${L.rec.newPaid}` : ''));
    for (const f of L.built || []) out.push(feedItem('check', '#bcd9ff', `Готова функція «${S.feature(f).t}»`, ''));
    for (const e of L.events || []) out.push(feedItem('mail', '#ffd95a', e.t, e.d));
    for (const n of L.notes || []) out.push(feedItem('info', '#e7eaf5', n, ''));
  }
  if (!out.length) out.push(feedItem('info', '#e7eaf5', 'Тут з’являтимуться події вашої компанії', 'Натисніть «Грати» або перемотайте час'));
  return `<ul class="lv-feed-l">${out.slice(0, 6).join('')}</ul>`;
}

export function liveHome(S, ui) {
  const s = S.s, L = liveState(ui), rw = S.runwayWeeks(), h = s.history, last = h.at(-1), prev = h.at(-2), fc = forecast(S, 4);
  const net = last && prev ? last.cash - prev.cash : 0;
  return `<section class="lv" aria-label="Живий офіс компанії">
    <div class="lv-warn" role="note">${icon('alert', 20)}<span><b>Перемотування зупиниться саме,</b> якщо прийде лист, що чекає вашого рішення, якщо грошей лишиться менше ніж на 8 тижнів або у вас закінчаться сили.</span></div>
    <div class="lv-grid"><div class="lv-stage">${liveScene(S)}<div class="lv-hud" aria-live="off"><span id="lv-day">${dayName(L.tick)}</span><span id="lv-clock">${clockText(L.tick)}</span><span class="lv-run" id="lv-run">Пауза</span><i class="lv-wk"><b id="lv-wkb"></b></i></div><p class="lv-cap">${S.s.flags.format === 'physical' ? 'Натискайте на будівлі: у кожній свої дії. Офіс керує вашим часом, магазин цінами й локацією, виробництво товаром і людьми, склад запасом, реклама покупцями.' : 'Натискайте на будівлі: у кожній свої дії. Штаб керує вашим часом, застосунок цінами, розробка функціями й людьми, маркетинг рекламою.'}</p></div>
      ${L.panel ? buildingPanel(S, L.panel) : `<aside class="lv-side">${missionsCard(S)}<h2>Що відбувається</h2>${feed(S)}<button class="btn sm" data-act="go" data-to="inbox">${icon('mail', 15)} Відкрити пошту</button></aside>`}</div>
    <div id="lv-note" role="status" aria-live="polite"></div>
    <div class="kpis"><div class="kpi"><span class="kpi-l">Гроші</span><b>${money(s.cash)}</b><small>${last && prev ? (net >= 0 ? '+' : '−') + money(Math.abs(Math.round(net / 7))).replace(' ₴', '') + ' ₴ за день' : 'на рахунку зараз'}</small></div>
      <div class="kpi"><span class="kpi-l">${s.flags.format === 'physical' ? 'Покупці' : 'Клієнти'}</span><b>${num(S.activeUsers())}</b><small>платять: ${num(S.paidUsers())}</small></div>
      <div class="kpi"><span class="kpi-l">Виручка за тиждень</span><b>${money(last?.rev || 0)}</b><small>${prev ? 'минулого: ' + money(prev.rev) : 'ще немає даних'}</small></div>
      <div class="kpi ${rw < 8 ? 'bad' : rw < 16 ? 'warn' : ''}"><span class="kpi-l">Вистачить грошей на</span><b>${rw === Infinity ? 'заробляємо' : rw > 104 ? '2+ роки' : Math.max(0, Math.floor(rw)) + ' тиж.'}</b><small>через місяць близько ${money(fc.cash)}</small></div></div></section>`;
}

// оновлення живих частин без перемальовування сцени (щоб не збивати анімацію)
export function paintLive(root, S, L) {
  const scene = root.querySelector('.lv-scene'); if (!scene) return;
  scene.dataset.night = isNight(L.tick) ? '1' : '0';
  paintCity(root, S, L);
  const set = (id, t) => { const el = root.querySelector('#' + id); if (el) el.textContent = t; };
  set('lv-day', dayName(L.tick)); set('lv-clock', clockText(L.tick));
  set('lv-run', L.run === 'pause' ? 'Пауза' : L.kind === 'play' ? 'Іде час' : 'Перемотування');
  const wk = root.querySelector('#lv-wkb'); if (wk) wk.style.width = ((L.tick + 1) / TICKS * 100) + '%';
  const note = root.querySelector('#lv-note');
  if (note) { const html = L.note ? `<p class="lv-notep">${icon('alert', 18)}<span>${esc(L.note)}</span>${L.noteGo ? `<button class="btn sm" data-act="go" data-to="${esc(L.noteGo)}">Відкрити</button>` : ''}</p>` : ''; if (note._h !== html) { note.innerHTML = html; note._h = html; } }
}
