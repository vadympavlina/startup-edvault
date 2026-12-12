// Симулятор стартапу · оболонка: меню, верхня панель, маршрути, старт, підсумки тижня, збереження.
import { IDEAS, BACKGROUNDS, ACHIEVEMENTS } from './data.js';
import { Sim, newGame, okState, money, num, pct, plural, dateText, WEEKS, HOURS, sum } from './sim.js';
import { ARCH, KINDS, SIZES, SCOPES, EXAMPLES, ideaCheck } from './custom.js';
import { serializeGame, unpackGame, fileName } from './file.js';
import { icon } from './icons.js';
import { takeMigration } from './migrate.js';
import { esc, $, $$, h, fill, modal, toast, termPop, confirmBox, logo, nl2br, failCard } from './ui.js';
import { coreViews, coreActs, coreIns, hoursUsed } from './v-core.js';
import { marketViews, marketActs, marketIns } from './v-market.js';
import { moneyViews, moneyActs, moneyIns } from './v-money.js';
import { peopleViews, peopleActs, peopleIns } from './v-people.js';
import { STAGES, stageInfo, viewStage, isOpen, unlock, syncStage, ADVANCED_VIEWS, isSimple, suggestHours, simOn } from './stages.js';
import { stageBar } from './v-stages.js';
import { finaleData, finaleHead, finaleHtml, finaleImage } from './finale.js';
import { deckFile, deckArchive } from './deck.js';
import { liveState, paintLive, forecast, TICKS, pendingLetters, cityStory } from './live.js';
import { newlyDone } from './missions.js';
import { applyWeekPlan, showAdvice, upgradeAdvice } from './bpanel.js';
import { cityCelebrate } from './city.js';
import { physicalWeek, setLoc, setOpen, setSup, order, openSecond, buildAt, upgradeBuild, demolishBuild, bestTile } from './physical.js';
import { exViews, exActs, installEx, goalNow, STAGE_T, exOf, exDone, exStars, stars } from './ex-core.js';
import './ex1.js';
import './ex-need.js';
import './ex-start.js';
import './ex1b.js';
import './ex-aud.js';
import './ex-brand.js';
import './ex-bbook.js';
import './ex2.js';
import './ex3.js';
import './ex3b.js';
import './ex4.js';
import './ex5.js';
import './ex6.js';
import './ex7.js';
import './ex8.js';
import './ex9.js';
import './ex10.js';

const teacher = document.documentElement.hasAttribute('data-teacher') ? await import('./teacher.js') : null;
const coach = teacher?.session();
const KEY = 'edvault-startup', IDEA_KEY = 'edvault-startup-idea';
const VIEWS = { ...coreViews, ...marketViews, ...moneyViews, ...peopleViews, ...exViews() };
const ACTS = { ...coreActs, ...marketActs, ...moneyActs, ...peopleActs, ...exActs, bp: (_, el) => { LV().panel = el.dataset.k; LV().branch = Number(el.dataset.branch) || 1; LV().pos = null; render(); }, bpClose: () => { LV().panel = ''; render(); }, bToggle: () => { const L = LV(); if (L.bOpen || L.tool) { L.bOpen = false; L.tool = ''; } else L.bOpen = true; render(); },
  openStory, replyNow, pickUpgrade,
  cityPlan: (_,el) => { applyWeekPlan(S,el.dataset.k); render(); },
  cityEventsOff: () => { S.setBudget('events',0); render(); toast('Заходи вимкнено','good'); },
  cityAds: (_,el) => {
    S.setBudget('ads',Number(el.dataset.v)); render();
    toast(S.s.mkt.ads ? 'Оголошення — ' + money(S.s.mkt.ads) + ' щотижня' : 'Оголошення вимкнено','good');
  },
  cityPrice: (_,el) => {
    const k = el.dataset.k;
    if (S.s.target !== k || S.modelOf(k) === 'free') return;
    S.setPrice(k,Number(el.dataset.v)); render(); toast('Нова ціна — ' + money(S.s.price[k]),'good');
  },
  quickForm: () => {
    if (!S.s.over && S.s.company.form === 'none' && S.register('fop')) {
      render(); toast('Оплату підключено. Завершіть тиждень, щоб побачити результат.', 'good');
    } else toast('Спершу відновіть баланс за допомогою міста.');
  },
  pickBoost: (_, el) => {
    S.chooseBoost(el.dataset.k);
    render();
  },
  citySafety: () => {
    S.s.flags.classic = !S.s.flags.classic;
    render();
  },
  startPilot: () => { if (S.startPilot()) { save(); render(); } },
  bTool: (_, el) => { const L = LV(); L.tool = L.tool === el.dataset.k ? '' : el.dataset.k; L.panel = ''; render(); }, bHeat: () => { LV().heat = !LV().heat; render(); },
  bBest: () => { const t = bestTile(S), L = LV(); if (!t || !L.tool) return toast('Вільних ділянок не лишилось.', 'bad'); const r = buildAt(S, L.tool, t[0], t[1]); toast(r.msg, r.ok ? 'good' : 'bad'); save(); render(); },
  bUp: (_, el) => { const r = upgradeBuild(S, +el.dataset.id); toast(r.msg, r.ok ? 'good' : 'bad'); save(); render(); },
  bDel: (_, el) => { const r = demolishBuild(S, +el.dataset.id); toast(r.msg, r.ok ? 'good' : 'bad'); if (r.ok) LV().panel = ''; save(); render(); },
  bpCut: () => { const k = S.s.target; if (S.s.price[k] > 0) { S.setPrice(k, S.s.price[k] * .9); toast('Ціну знижено на 10%.', 'good'); save(); render(); } },
  phLoc: (_, el) => { setLoc(S, el.dataset.k); save(); render(); }, phOpen: (_, el) => { setOpen(S, el.dataset.k); save(); render(); }, phSup: (_, el) => { setSup(S, el.dataset.k); save(); render(); },
  phOrder: (_, el) => { const r = order(S, +el.dataset.n); toast(r.msg, r.ok ? 'good' : 'bad'); save(); render(); }, phSecond: () => { const r = openSecond(S); toast(r.msg, r.ok ? 'good' : 'bad'); save(); render(); } };
const INS = { ...coreIns, ...marketIns, ...moneyIns, ...peopleIns };
// чотири вкладки й пошта; розділи всередині вкладки — другим рядком
const TABS = [
  ['home', 'Головна', 'home', ['dash']],
  ['market', 'Продукт і клієнти', 'box', ['customers', 'plan', 'product', 'brand', 'marketing', 'promo']],
  ['money', 'Гроші', 'wallet', ['pricing', 'finance', 'payments', 'investors', 'invest']],
  ['people', 'Люди', 'users', ['team', 'freelance']],
  ['mail', 'Пошта', 'mail', ['inbox']],
];
const tabOf = v => VIEWS[v]?.ex ? TABS[0] : TABS.find(t => t[3].includes(v));
// «що тут робити» — одне-два речення на початку кожного розділу
const VIEW_HINTS = {
  customers: 'Натисніть «Інтерв\'ю» на картці групи й поставте три запитання. Питайте про те, що людина вже робить, а не «чи сподобається вам ідея».',
  plan: 'Заповніть блоки своїми словами або оберіть варіанти. Позначка покаже, що підтверджено інтерв\'ю, а що поки лише ваша здогадка.',
  product: 'Натисніть «У роботу» на функціях, які найбільше потрібні клієнтам. Коли буде готова хоч одна — запускайте першу версію.',
  brand: 'Оберіть колір, шрифт, тон і позиціонування так, щоб вони подобалися вашим клієнтам. Відсоток угорі показує, наскільки влучили.',
  marketing: 'Оберіть, як люди про вас дізнаються: реклама, блогери, соцмережі. Праворуч видно, скільки відвідувачів дає кожен спосіб.',
  promo: 'Акції ненадовго збільшують продажі, але зменшують заробіток з кожного клієнта.',
  pricing: 'Поставте ціну. Занизька не покриє витрати, зависока відлякає клієнтів. Підказка — скільки вони вже витрачають (з інтерв\'ю).',
  finance: 'Зареєструйте ФОП, щоб клієнти могли платити. Тут же видно, на що йдуть гроші.',
  payments: 'Оберіть, через що клієнти платитимуть. Різні системи беруть різну комісію.',
  investors: 'Інвестори дають гроші за частку компанії. Спершу підготуйте презентацію й дізнайтеся, що вони вимагають.',
  invest: 'Вільні гроші можна вкласти, але лише ті, що не знадобляться на зарплати й рахунки найближчим часом.',
  team: 'Проведіть співбесіду з кандидатом, щоб дізнатися його навички, і запропонуйте зарплату. Наймайте, коли самі вже не встигаєте.',
  freelance: 'Підробіток дає гроші, коли їх бракує, але забирає ваші години від стартапу.',
  inbox: 'Тут листи від клієнтів, інвесторів і наставниці. Деякі чекають на ваше рішення.',
};

/* ═════════ стан ═════════ */
let S = null;
const ui = { view: 'dash' };
// гра, перенесена зі старої адреси: кладемо в сховище, якщо тут ще немає власного збереження
let migrated = '';
{
  const mig = !teacher && await takeMigration();
  if (mig) {
    try {
      if (localStorage.getItem(KEY)) migrated = 'exists';
      else if (okState(JSON.parse(mig.k).s)) { localStorage.setItem(KEY, mig.k); if (mig.i) localStorage.setItem(IDEA_KEY, mig.i); migrated = 'ok'; }
    } catch { /* пошкоджені дані — ігноруємо */ }
  }
}
// Гра зі старої версії (без позначки режиму) відкривається в новому форматі: спершу підготовка, кнопки тижня немає.
// Симуляція відкривається лише після всіх дев'яти етапів (тоді кнопка «Запустити симуляцію» продовжить гру з поточного тижня).
const oldFormat = T => { if (T.s.flags.simStarted === undefined) T.s.flags.simStarted = false; };
const BROKEN_KEY = 'edvault-startup-broken', BAK_KEY = 'edvault-startup-prev';
let broken = null; // сире збереження, яке не вдалося прочитати: його не стираємо
try {
  const raw = !teacher && localStorage.getItem(KEY);
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      if (saved && okState(saved.s)) { S = new Sim(saved.s); ui.view = saved.view || 'dash'; oldFormat(S); } else broken = raw;
    } catch { broken = raw; S = null; }
  }
} catch { /* сховище недоступне */ }
if (broken) { try { localStorage.setItem(BROKEN_KEY, broken); } catch { /* немає місця */ } }
let saveWarned = false, stale = false;
const save = () => {
  if (teacher || !S || stale) return; // збереження вимкнене, поки гра змінилася в іншій вкладці: інакше вкладки затирали б одна одну
  try { localStorage.setItem(KEY, JSON.stringify({ s: S.s, view: ui.view })); saveWarned = false; }
  catch {
    // сховище переповнене чи заборонене: гра триває, але прогрес не збережеться в браузері
    if (!saveWarned) { saveWarned = true; toast('Браузер не зберіг прогрес: немає місця або заборонено сховище. Збережіть гру у файл.', 'bad'); }
  }
};

/* ═════════ контекст для розділів ═════════ */
const C = {
  get S() { return S; }, ui,
  // перехід із коду (підказка, лист, кнопка завдання) відкриває розділ навіть до його етапу
  go(v) { if (lvTimer) lvStop(); if (!VIEWS[v]) return; if (S && !isOpen(S, v)) { askUnlock(v); return; } ui.view = v; const t = tabOf(v); if (t) (ui.tabLast ||= {})[t[0]] = v; if (v !== 'dash' && !v.startsWith('ex-')) ui.stage = null; closeMore(); render(); $('#main').scrollTo?.(0, 0); scrollTo(0, 0); if (!document.querySelector('.modal-back, .md-back, .wizard')) $('#main').focus({ preventScroll: true }); },
  render: () => render(), save, toast,
  out(k, text) { const el = document.querySelector(`[data-out="${k}"]`); if (el) el.textContent = text; },
  topbar: () => topbar(), theme: () => theme(), ending: () => ending(),
  // підсвітити, що натиснути: після переходу з кнопки завдання
  flash(sel) { requestAnimationFrame(() => { const el = document.querySelector(sel); if (!el) return; el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2600); }); },
  suggestHours() { const h = suggestHours(S, stageInfo(S).cur); for (const [k, v] of Object.entries(h)) S.setHours(k, v); render(); toast(`Години розподілено під етап «${STAGES[stageInfo(S).cur].t}». Їх можна змінити.`, 'good'); },
  saveFile: () => saveFile(), openFile: () => openFile(),
};

/* ═════════ збереження у файл і відкриття з файлу ═════════ */
function saveFile() {
  if (teacher || !S) return;
  S.s.flags.fileWeek = S.s.week; S.s.flags.fileSaves = (S.s.flags.fileSaves || 0) + 1; S.s.flags.fileSavedAt = new Date().toISOString();
  const name = fileName(S), blob = new Blob([serializeGame(S, ui)], { type: 'application/octet-stream' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  save(); toast(`Файл збережено: ${name}`, 'good');
  if (!document.querySelector('.wizard')) render();
}
let fileInput = null;
function openFile() {
  if (teacher && lvTimer) lvStop();
  if (!fileInput) {
    fileInput = h('<input type="file" accept=".edvault,.json,application/json" hidden>');
    document.body.appendChild(fileInput);
    fileInput.addEventListener('change', () => { const f = fileInput.files[0]; fileInput.value = ''; if (f) readFile(f); });
  }
  fileInput.click();
}
function readFile(f) {
  if (teacher && lvTimer) lvStop();
  if (f.size > 20e6) { toast('Файл завеликий для збереження симулятора', 'bad'); return; }
  const r = new FileReader();
  r.onload = () => loadText(String(r.result));
  r.onerror = () => toast('Не вдалося прочитати файл', 'bad');
  r.readAsText(f, 'utf-8');
}
function loadText(text) {
  const res = unpackGame(text);
  if (!res.ok) { toast(res.error, 'bad'); return; }
  const T = new Sim(res.state), sm = res.summary || {};
  if (teacher && T.s.over?.kind === 'time') T.s.over = null;
  const rows = [['Учень', T.s.founder.name], ['Клас або група', T.s.founder.group || '—'], ['Компанія', T.s.company.name], ['Ідея', T.I.t], ['Тиждень', `${T.s.week + 1}${teacher ? '' : ' з ' + WEEKS}`], ['Стан', T.s.over ? { bankrupt: 'компанія закрилася', sold: 'компанію продано', time: 'гру завершено' }[T.s.over.kind] : 'гра триває'], ['Гроші', money(T.s.cash)], ['Збережено', res.savedAt ? new Date(res.savedAt).toLocaleString('uk-UA') : sm['Збережено'] || '—']];
  const replacing = !teacher && S && !document.querySelector('.wizard');
  modal({ title: 'Відкрити гру з файлу', cls: 'file-open', html: `<table class="tbl file-sum"><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</tbody></table>
    ${res.edited || T.s.flags.editedFile ? `<p class="note bad">${icon('alert', 16)} <span>Файл змінювали вручну після збереження. Результати можуть не відповідати справжній грі.</span></p>` : `<p class="note ok">${icon('check', 16)} <span>Файл цілий: його не змінювали після збереження.</span></p>`}
    ${teacher ? '<p class="sm muted">Відкриється тимчасова копія. Поточна демонстрація завершиться без збереження.</p>' : ''}
    ${replacing ? `<p class="sm muted">Поточна гра «${esc(S.s.company.name)}» (тиждень ${S.s.week + 1}) буде замінена. Якщо вона ще потрібна — <button class="link" data-f="saveCur">спершу збережіть її у файл</button>.</p>` : ''}
    <div class="row end gap wrap"><button class="btn" data-f="report">Відкрити звіт</button>${teacher && !T.s.flags.simStarted && !T.s.over ? '<button class="btn" data-f="online">Онлайн-бізнес</button><button class="btn primary" data-f="physical">Фізичний бізнес</button>' : `<button class="btn primary" data-f="play">${T.s.over ? 'Відкрити гру' : 'Продовжити гру'}</button>`}</div>`,
    onOpen: api => api.el.addEventListener('click', e => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      if (b.dataset.f === 'saveCur') { saveFile(); return; }
      if (res.edited) T.s.flags.editedFile = true;
      if (teacher) {
        const mode = b.dataset.f;
        api.close();
        teachGame(T,mode==='online'||mode==='physical'?mode:T.s.flags.format,mode==='report');
        return;
      }
      oldFormat(T); lvReset(); S = T; window.Startup.S = S;
      for (const k of Object.keys(ui)) delete ui[k];
      Object.assign(ui, res.ui, { view: b.dataset.f === 'report' ? 'report' : VIEWS[res.ui.view] ? res.ui.view : 'dash' });
      document.querySelector('.wizard')?.remove(); document.body.classList.remove('wz-on');
      api.close(); render(); save();
      toast(`Гру «${S.s.company.name}» відкрито`, 'good');
    }) });
}

/* ═════════ малювання ═════════ */
// частину сторінки переписуємо лише тоді, коли її розмітка справді змінилася
const setHtml = (el, html) => { if (el && el._h !== html) { fill(el, html); el._h = html; } };
// після перемальовки повертаємо фокус на «ту саму» кнопку, щоб клавіатура не губилася
const focusKey = el => el && el !== document.body && el.dataset && (el.dataset.act || el.dataset.in) ? [el.tagName, ...['act', 'in', 'k', 'd', 'to', 'id', 'i', 'v'].map(a => el.dataset[a] ?? '')].join('|') : null;
// колір компанії учень обирає сам, тож рахуємо читабельні відтінки: для кнопок з білим текстом
// і для тексту на світлому тлі — той самий тон, але темніший, доки контраст не сягне 4,5:1
const hexRgb = h => { const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lumOf = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const ratio = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const INK = [29, 36, 51];
function readable(hex, against, need) {
  let c = hexRgb(hex);
  for (let i = 0; i < 20 && ratio(c, against) < need; i++) c = c.map((v, k) => Math.round(v * .92 + INK[k] * .08));
  return `rgb(${c.join(', ')})`;
}
const themeCache = {};
function theme() {
  if (!S) return;
  const col = S.s.company.color, st = document.documentElement.style;
  const t = themeCache[col] ||= { acc: readable(col, [255, 255, 255], 4.6), tx: readable(col, [236, 240, 239], 4.6) };
  st.setProperty('--acc', t.acc); st.setProperty('--acc-tx', t.tx); st.setProperty('--acc-soft', col + '1f');
}
const runwayText = rw => rw === Infinity ? 'прибуток' : rw > 104 ? '2+ роки' : `${Math.max(0, Math.floor(rw))} ${plural(Math.max(0, Math.floor(rw)), 'тиждень', 'тижні', 'тижнів')}`;
function topbar() {
  if (!S) return;
  if (teacher) setHtml($('#coach'),teacher.panel(S,LV().kind==='teacher',coach));
  const s = S.s, rw = S.runwayWeeks(), e = Math.round(s.founder.energy);
  setHtml($('#top'), `<button class="tp-brand" data-act="go" data-to="dash" title="${esc(s.company.name)}: ${esc(S.I.t)}. На головну">${logo(s.company, 36)}<span><b>${esc(s.company.name)}</b><small>${simOn(S) ? `Тиждень ${s.week + 1}${teacher ? '' : ' з ' + WEEKS} · ${dateText(s.week)}` : `Підготовка · етап ${Math.min(STAGES.length, stageInfo(S).cur + 1)} з ${STAGES.length}`}</small></span></button>
    <div class="tp-stats">
      <span class="tp-s ${s.cash < 30000 ? 'bad' : ''}" title="Гроші компанії">${icon('wallet', 16)}<span><small>Гроші</small><b>${money(s.cash)}</b></span></span>
      ${simOn(S) ? '' : `<span class="tp-s ${rw < 8 ? 'bad' : rw < 16 ? 'warn' : ''} hide-t" title="На скільки тижнів вистачить грошей">${icon('clock', 16)}<span><small>Вистачить на</small><b>${runwayText(rw)}</b></span></span>
      <span class="tp-s hide-m" title="Скільки людей користуються продуктом">${icon('users', 16)}<span><small>Клієнти</small><b>${num(S.activeUsers())}</b></span></span>`}
      <span class="tp-s ${e < 30 ? 'bad' : e < 60 ? 'warn' : ''} hide-m" title="Ваші сили. Падають, якщо працювати забагато">${icon('bolt', 16)}<span><small>Сили</small><b>${e}%</b></span></span>
    </div>
    ${teacher ? `<button class="btn ib-b" data-act="openFile" aria-label="Відкрити файл" title="Відкрити файл">${icon('open',18)}</button>` : `<button class="btn top-save" data-act="saveFile" title="Зберегти всю гру у файл (Ctrl+S)" aria-label="Зберегти гру у файл">${icon('save', 16)}<span>Зберегти</span></button>`}
    <div class="more-w"><button class="btn ib-b" data-act="more" aria-label="Ще" aria-expanded="${!!ui.more}" title="Ще">${icon('more', 18)}</button>${ui.more ? morePop() : ''}</div>
    ${simOn(S) ? timeControls()
      : `<button class="btn primary end-week prep" data-act="go" data-to="dash" title="Спершу пройдіть усі десять етапів: тоді відкриється запуск симуляції">${icon('flag', 16)}<span>Підготовка: ${stageInfo(S).list.filter(x => x.done).length} з ${STAGES.length} етапів</span></button>`}`);
}
function morePop() {
  const s = S.s;
  return `<div class="more-pop" role="menu"><div class="founder"><span class="av">${esc(s.founder.name.split(' ').map(x => x[0]).join('').slice(0, 2))}</span><div><b>${esc(s.founder.name)}</b><small>${BACKGROUNDS[s.founder.bg].t} · ${pct(S.stake(), 0)} компанії</small></div></div>
    <button role="menuitem" data-act="openFile">${icon('open', 16)} Відкрити гру з файлу</button>
    <button role="menuitem" data-act="go" data-to="report">${icon('award', 16)} Підсумковий звіт</button>
    ${!teacher && deckReady() ? `<button role="menuitem" data-act="deck">${icon('download', 16)} Завантажити презентацію (.zip)</button>` : ''}
    ${!simOn(S) && stageInfo(S).allDone ? `<button role="menuitem" data-act="startSim">${icon('rocket', 16)} Запустити симуляцію</button>` : ''}
    ${simOn(S) && !s.over ? `<button role="menuitem" data-act="stopSim">${icon('flag', 16)} Завершити симуляцію</button>` : ''}
    <button role="menuitem" data-act="go" data-to="help">${icon('book', 16)} Довідник і словник</button>
    <button role="menuitem" data-act="simple" aria-pressed="${isSimple(S)}">${icon(isSimple(S) ? 'check' : 'wrench', 16)} ${isSimple(S) ? 'Простий режим увімкнено' : 'Увімкнути простий режим'}</button>
    <button role="menuitem" data-act="newGame">${icon('refresh', 16)} Нова гра</button>
    <small class="ver">Версія гри 28.11.2026 · режим: ${simOn(S) ? 'симуляція' : 'підготовка'}</small>
    ${teacher ? '<small>Режим викладача · Без збереження</small>' : `<small class="${s.flags.fileWeek != null ? '' : 'warn'}">${s.flags.fileWeek != null ? `У файл збережено на тижні ${s.flags.fileWeek + 1}` : 'Гру ще не зберігали у файл'}</small>`}</div>`;
}
const closeMore = () => { if (ui.more) { ui.more = false; topbar(); } };
// тонка смужка поточного етапу: на головній замість неї весь маршрут, на сторінках вправ — кнопка «До етапу»
function road(info) {
  setHtml($('#road'), ui.view === 'dash' || simOn(S) || VIEWS[ui.view]?.ex ? '' : stageBar(S, info));
}
function tabs(info) {
  const s = S.s, unread = s.inbox.filter(m => !m.read || (m.choices && m.chosen == null)).length;
  const cur = tabOf(ui.view);
  const badge = k => k === 'mail' && unread ? `<span class="badge" aria-hidden="true">${unread}</span>` : k === 'money' && Object.values(s.inv).some(x => x.status === 'offer') && isOpen(S, 'investors', info) ? '<span class="badge">!</span>' : '';
  const views = cur ? cur[3].filter(v => !isSimple(S) || !ADVANCED_VIEWS.includes(v) || ui.view === v) : [];
  const sub = views.length > 1 ? `<div class="subtabs" role="group" aria-label="Розділи вкладки">${views.map(v => {
    const open = isOpen(S, v, info), st = viewStage(v);
    return `<button class="st-it ${ui.view === v ? 'on' : ''} ${open ? '' : 'locked'}" data-act="${open ? 'go' : 'locked'}" data-to="${v}" ${ui.view === v ? 'aria-current="page"' : ''} ${open ? '' : `title="Знадобиться на етапі ${st + 1} «${esc(STAGES[st].t)}»"`}>${icon(open ? VIEWS[v].icon : 'lock', 15)}<span>${VIEWS[v].t}</span>${v === 'product' && S.canLaunch() ? '<span class="badge dot"></span>' : ''}</button>`;
  }).join('')}</div>` : '';
  setHtml($('#tabs'), `<div class="navtabs-in">${TABS.map(([k, t, ic, views]) => `<button class="tab ${cur?.[0] === k ? 'on' : ''}" data-act="tab" data-k="${k}" ${cur?.[0] === k ? 'aria-current="page"' : ''}>${icon(ic, 18)}<span>${k === 'market' ? 'Продукт<span class="tab-more"> і клієнти</span>' : t}</span>${badge(k)}${k === 'mail' && unread ? `<span class="sr-only">, непрочитаних: ${unread}</span>` : ''}</button>`).join('')}</div>${sub}`);
}
// коли пройдено етап, один раз вітаємо й показуємо, що відкрилося далі (старі збереження не вітаємо задним числом)
let celebrating = false;
function celebrate(info) {
  const f = S.s.flags, passed = info.allDone ? info.list.length : info.cur;
  if (f.stCel == null) { f.stCel = passed; return; }
  if (passed <= f.stCel || celebrating || document.querySelector('.md, .wizard')) return;
  const i = passed - 1, got = exOf(i).filter(e => exDone(S, e.id)), star = got.reduce((n, e) => n + exStars(S, e.id), 0), nx = STAGES[passed];
  f.stCel = passed; celebrating = true;
  const opened = nx ? nx.open.filter(v => VIEWS[v] && !STAGES[i].open.includes(v)).map(v => VIEWS[v].t) : [];
  modal({ title: `Етап ${i + 1} «${STAGES[i].t}» пройдено`, cls: 'stage-done', onClose: () => { celebrating = false; render(); },
    html: `<p class="sd-big">${icon('check', 28)}</p><p>Вправ виконано: <b>${got.length} з ${exOf(i).length}</b>.${star >= got.length * 3 && got.length ? ' Усі — майстерно.' : ''}</p>
      ${nx ? `<p><b>Далі: етап ${passed + 1} «${esc(nx.t)}».</b> ${esc(nx.why)}</p>${opened.length ? `<p class="sm muted">Відкрилися розділи: ${esc(opened.join(', '))}.</p>` : ''}` : `<p><b>Усі дев’ять етапів пройдено.</b> ${simOn(S) ? 'Тепер просто грайте далі, а підсумки дивіться у звіті.' : 'Підготовку завершено: на головній відкрилась кнопка «Запустити симуляцію».'}</p>`}
      <div class="row end gap"><button class="btn primary" data-md-close>${nx ? 'До наступного етапу' : simOn(S) ? 'Чудово' : 'До запуску'}</button></div>` });
}

function render() {
  if (!S) return;
  $('.app').inert = !!document.querySelector('.wizard');
  document.body.classList.toggle('simple', isSimple(S));
  const info = syncStage(S), fk = focusKey(document.activeElement);
  if (!teacher) setTimeout(() => { if (S) celebrate(info); }, 0);
  // повідомлення про місію з паузою, щоб не затьмарити повідомлення про саму дію
  if (simOn(S)) { const nd = newlyDone(S); if (nd.length) { nd.forEach((m, i) => setTimeout(() => toast('Місія виконана: ' + m.t, 'good'), 1700 * (i + 1))); cityCelebrate(); save(); } }
  for (const part of [theme, topbar, () => road(info), () => tabs(info)]) { try { part(); } catch (e) { console.error(e); } }
  const V = VIEWS[ui.view] || VIEWS.dash;
  const hint = VIEW_HINTS[ui.view] && !S.s.dismissed['hint-' + ui.view] ? `<aside class="view-hint" aria-label="Підказка до розділу">${icon('bulb', 18)}<p>${VIEW_HINTS[ui.view]}</p><button class="btn sm ghost" data-act="dismissTip" data-id="hint-${ui.view}">Зрозуміло</button></aside>` : '';
  let body;
  try { body = V.render(S, ui, info); } catch (e) {
    console.error('Розділ ' + ui.view, e);
    body = failCard('Цей розділ не вдалося показати', 'Збереження містить дані, яких гра не розуміє. Інші розділи працюють. Збережіть гру у файл і напишіть викладачеві.', `<div class="row gap wrap"><button class="btn" data-act="go" data-to="dash">На головну</button><button class="btn" data-act="saveFile">${icon('save', 16)} Зберегти у файл</button></div>`);
  }
  const previous = document.querySelector('.lv-pop .cb-b');
  const panelKey = previous?.closest('.cb')?.getAttribute('aria-label');
  const panelScroll = previous?.scrollTop || 0;
  setHtml($('#main'), `${ui.view === 'dash' ? '' : `<header class="pg-h"><h1>${icon(V.icon, 24)} ${V.t}</h1>${S.s.over ? `<span class="chip bad">Гру завершено</span>` : ''}</header>${hint}`}${body}`);
  if (teacher) {
    if (ui.view === 'help') $('#main [data-act="saveFile"]')?.closest('section')?.remove();
    $$('#main [data-act="saveFile"],#main [data-act="print"],#main [data-do="dlSvg"],#main [data-do="dlPng"]').forEach(el=>el.remove());
  }
  lvPaint();
  const panel = document.querySelector('.lv-pop .cb-b');
  if (panel) {
    showAdvice(S, LV().panel, panel);
    const box = panel.closest('.lv-pop');
    const top = document.querySelector('.top')?.offsetHeight || 0;
    box.style.setProperty('--city-top', top + 30 + 'px');
    const sections = [...panel.querySelectorAll('[data-section]')];
    if (sections.length > 1 && !box.querySelector('.cb-jumps')) {
      const nav = document.createElement('div');
      nav.className = 'cb-jumps';
      for (const section of sections) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = section.dataset.section;
        button.addEventListener('click', () => {
          panel.scrollTop += section.getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
          section.focus({preventScroll:true});
        });
        nav.append(button);
      }
      panel.before(nav);
    }
    if (panelKey === panel.closest('.cb').getAttribute('aria-label')) panel.scrollTop = panelScroll;
    else {
      box.scrollIntoView({block:'nearest'});
      panel.closest('.cb').querySelector('.cb-x')?.focus({preventScroll:true});
    }
  }
  if (fk && (!document.activeElement || document.activeElement === document.body)) [...document.querySelectorAll('[data-act], [data-in]')].find(el => focusKey(el) === fk && !el.disabled)?.focus({ preventScroll: true });
  save();
}

/* ═════════ кінець тижня ═════════ */
async function endWeek() {
  const s = S.s;
  if (!simOn(S)) { toast('Спершу пройдіть підготовку: усі десять етапів. Потім відкриється запуск симуляції.', 'bad'); return; }
  s.flags.weekDone = true;
  if (s.over) return ending();
  const pending = s.inbox.filter(m => m.choices && m.chosen == null && m.until === s.week);
  if (pending.length && !await confirmBox('Є листи, які чекають на ваше рішення', 'Завершити тиждень', { sub: `Якщо не відповісте цього тижня, рішення ухвалять без вас: ${pending.map(m => `«${m.title}»`).join(', ')}.` })) { C.go('inbox'); return; }
  if (hoursUsed(S) > 62 && !await confirmBox(`Ви запланували ${hoursUsed(S)} годин роботи`, 'Так, працюю', { sub: 'Енергія різко впаде, а з нею — продуктивність. Можливо, варто додати відпочинку?' })) return;
  const rep = weekCore();
  weekModal(rep);
  render();
}
// сам перехід на наступний тиждень: години, резервна копія, розрахунок, цілі, збереження (без вікон)
function weekCore(automatic = false) {
  if (teacher && !automatic) coach.clearSteps();
  const s = S.s;
  // Поважаємо вибір у штабі до кінця поточного тижня.
  if (s.flags.cityHours !== s.week) {
    for (const [k, v] of Object.entries(suggestHours(S, stageInfo(S).cur))) S.setHours(k, v);
  }
  if (!teacher) try { const cur = localStorage.getItem(KEY); if (cur && !stale) localStorage.setItem(BAK_KEY, cur); } catch { /* немає місця: резервна копія не обов'язкова */ } // копія на початок тижня: її можна відновити, якщо щось зламається
  const rep = S.endWeek(s.flags.format === 'physical' ? physicalWeek : undefined);
  const gs = goalNow(S);
  if (gs && !gs.g.done && gs.status === 'done') { gs.g.done = true; S.mail({ from: 'Наставниця Ірина', kind: 'mentor', title: 'Ціль досягнуто!', body: `Ви досягли своєї SMART-цілі: ${gs.g.text}. Саме так працюють вимірні цілі: їх видно, і ними можна пишатися. Поставте нову, трохи амбітнішу.` }); toast('SMART-ціль досягнуто!', 'good'); }
  else if (gs && gs.status === 'late' && !gs.g.left) { gs.g.left = true; S.mail({ from: 'Наставниця Ірина', kind: 'mentor', title: 'Термін цілі минув', body: `Ціль «${gs.g.text}» не досягнуто в строк. Це нормально: подумайте, що завадило — ціль була завеликою, чи бракувало дій? Поставте нову ціль у вправі SMART.` }); }
  save();
  return rep;
}
/* ═════════ час: пауза, грати, перемотування ═════════
   Тиждень складається з 14 півдобових кроків (ранок і вечір). «Грати» пускає час із нормальною швидкістю, «День», «Тиждень» і «Місяць»
   перемотують його. Перемотування зупиняється саме: на листі, що чекає рішення, коли грошей мало або закінчуються сили. */
let lvTimer = null, lvBusy = false;
const LV = () => liveState(ui);
function timeControls() {
  const L = LV(), run = L.run !== 'pause', over = !!S.s.over;
  if (teacher && L.kind === 'teacher') return '<button class="btn" data-act="liveToggle">Пауза</button>';
  const b = (on, act, ic, label, extra = '') => `<button class="btn sp ${on ? 'on' : ''}" data-act="${act}" ${extra} ${over ? 'disabled' : ''}>${icon(ic, 16)}<span>${label}</span></button>`;
  return `<div class="speed" role="group" aria-label="Керування часом">${b(L.kind === 'play', 'liveToggle', run ? 'pause' : 'play', run ? 'Пауза' : 'Грати', `aria-pressed="${run}"`)}${b(L.kind === 'day', 'liveFf', 'next', 'День', 'data-n="day"')}<button class="btn sp end-week ${S.s.flags.weekDone ? '' : 'pulse'} ${L.kind === 'week' ? 'on' : ''}" data-act="endWeek" title="Перемотати до кінця тижня: гра порахує клієнтів і гроші й покаже підсумок" ${over ? 'disabled' : ''}>${icon('fast', 16)}<span>Тиждень</span></button>${b(L.kind === 'month', 'liveFf', 'skip', 'Місяць', 'data-n="month"')}</div>`;
}
document.addEventListener('city-build', e => { if (!S || !e.detail) return; const d = e.detail, r = buildAt(S, d.k, d.i, d.j); toast(r.msg, r.ok ? 'good' : 'bad'); if (r.ok) { save(); render(); } });
document.addEventListener('city-go', e => { if (!S) return; if (teacher && LV().kind === 'teacher') lvStop(); const d = e.detail, L = LV(), k = typeof d === 'object' && d ? d.k : d || ''; if (!k && !L.panel) return; L.panel = k; L.branch = d?.branch || 1; if (typeof d === 'object' && d && d.x != null) L.pos = { x: d.x, y: d.y }; render(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S && ui.live && (ui.live.tool || ui.live.panel) && !document.querySelector('.md-back')) { if (ui.live.tool) ui.live.tool = ''; else ui.live.panel = ''; render(); } });
const lvPaint = () => { const root = document.querySelector('.lv'); if (root && S) { paintLive(root, S, LV()); if (teacher && LV().kind === 'teacher') root.querySelector('#lv-run').textContent = 'Автопілот'; } };
function lvReset() { clearInterval(lvTimer); lvTimer = null; lvBusy = false; }
function lvStop(note = '', go = '') { clearInterval(lvTimer); lvTimer = null; const L = LV(); L.run = 'pause'; L.kind = ''; L.left = 0; L.note = note; L.noteGo = go; if (go === 'inbox' && pendingLetters(S).length) { L.panel = 'hq'; render(); lvPaint(); } else lvPaint(); topbar(); } // лист, що чекає рішення: одразу відкриваємо штаб з картками вибору
function lvRun(kind, ticks, ms) {
  clearInterval(lvTimer); const L = LV(); L.run = kind === 'play' ? 'play' : 'ff'; L.kind = kind; L.left = ticks; L.reps = []; L.note = ''; L.noteGo = ''; L.from = { cash: S.s.cash, users: S.activeUsers() };
  lvTimer = setInterval(lvTick, ms); lvPaint(); topbar();
}
function lvCan() {
  if (!S || !simOn(S)) { toast('Спершу пройдіть підготовку: усі десять етапів. Потім відкриється запуск симуляції.', 'bad'); return false; }
  if (S.s.over) { ending(); return false; }
  if (pendingLetters(S).length) { lvStop('Час не піде, поки лист чекає вашого рішення. Відповідьте на нього.', 'inbox'); toast('Спершу відповідьте на лист: він чекає вашого рішення', 'bad'); return false; }
  return true;
}
function lvStopReason(L) {
  const s = S.s, rw = S.runwayWeeks();
  if (s.history.at(-1)?.grant) return ['Місто допомогло грошима. Перевірте витрати й спробуйте іншу стратегію.', 'finance'];
  if (pendingLetters(S).length) return ['Прийшов лист, що чекає вашого рішення. Час зупинено.', 'inbox'];
  if (rw !== Infinity && rw < 8 && s.week - L.lowAt >= 4) { L.lowAt = s.week; return ['Грошей лишилось менше ніж на 8 тижнів. Час зупинено: подумайте, що змінити.', 'finance']; }
  if (s.founder.energy < 30 && s.week - L.tiredAt >= 4) { L.tiredAt = s.week; return ['У вас майже не лишилось сил. Час зупинено: додайте відпочинку.', 'dash']; }
  return null;
}
async function lvWeekEnd(L) {
  if (S.s.over) { lvStop(); ending(); return false; }
  if (teacher && L.kind === 'teacher') { autoWeek(); return false; }
  const manual = L.kind === 'week' || L.kind === 'day', w0 = S.s.week;
  if (!manual && pendingLetters(S).length) { lvStop('Час зупинено: лист чекає вашого рішення.', 'inbox'); return false; }
  if (manual) { await endWeek(); if (S.s.week === w0) { lvStop(); return false; } }
  else {
    const rep = weekCore(); L.reps.push(rep); render();
    if (L.kind === 'play') toast(`Тиждень ${rep.week + 1} завершено: ${rep.cashAfter >= rep.cashBefore ? '+' : '−'}${money(Math.abs(rep.cashAfter - rep.cashBefore))}`);
    if (S.s.over) { lvStop(); ending(); return false; }
  }
  L.tick = 0;
  const why = lvStopReason(L); if (why) { lvStop(why[0], why[1]); toast(why[0], 'bad'); return false; }
  return true;
}
async function lvTick() {
  if (!S || lvBusy || document.hidden || document.querySelector('.md-back, .wizard')) return;
  const L = LV(); if (L.run === 'pause') return;
  lvBusy = true;
  try {
    if (teacher && L.kind === 'teacher' && coach.notes.length) {
      if (coach.advance(TICKS)) { autoWeek(); return; }
      L.tick = Math.floor(coach.elapsed / coach.notes.length);
      lvPaint();
      if (coach.elapsed % TICKS === 0) topbar();
      return;
    }
    if (L.tick < TICKS - 1) L.tick++; else if (!await lvWeekEnd(L)) return;
    if (L.kind !== 'play' && --L.left <= 0) { const kind = L.kind, reps = L.reps.slice(); lvStop(); if (kind === 'month' && reps.length) monthModal(reps); }
    else lvPaint();
  } finally { lvBusy = false; }
}
function monthModal(reps) {
  const first = reps[0], last = reps.at(-1), rev = sum(reps.map(r => r.money?.revenue || 0)), np = sum(reps.map(r => r.rec?.newPaid || 0)), evs = reps.flatMap(r => r.events || []);
  const d = last.cashAfter - first.cashBefore;
  modal({ title: 'Місяць позаду', cls: 'week', html: `<p class="wk-say">${icon(d >= 0 ? 'trend' : 'info', 18)} ${d >= 0 ? 'За місяць ви заробили більше, ніж витратили.' : `За місяць ви витратили на ${money(-d)} більше, ніж заробили.`}</p>
    <div class="wk-cash"><div><small>Було</small><b>${money(first.cashBefore)}</b></div>${icon('right', 22)}<div><small>Стало</small><b>${money(last.cashAfter)}</b></div><span class="dl ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${money(Math.abs(d))}</span></div>
    <div class="mini-stats"><div><span>Виручка за місяць</span><b class="pos">${money(rev)}</b></div><div><span>Нових платних клієнтів</span><b>${np}</b></div><div><span>Подій</span><b>${evs.length}</b></div></div>
    ${evs.slice(0, 6).map(e => `<p class="note">${icon('mail', 16)} <b>${esc(e.t)}</b> — ${esc(e.d)}</p>`).join('')}
    <div class="row end gap"><button class="btn primary" data-md-close autofocus>Продовжити ${icon('right', 16)}</button></div>` });
}
async function liveFf(n) {
  if (!S) return;
  if (!simOn(S)) { toast('Спершу пройдіть підготовку: усі десять етапів. Потім відкриється запуск симуляції.', 'bad'); return; }
  if (S.s.over) return ending();
  const L = LV(); S.s.flags.weekDone = true;
  if (pendingLetters(S).length && !S.s.flags.classic) { lvStop(); replyNow(); return; }
  if (n === 'day') return lvRun('day', 2, 260);
  if (n === 'week') return lvRun('week', Math.max(1, TICKS - L.tick), 110);
  if (n === 'month') {
    if (!lvCan()) return;
    const fc = forecast(S, 4);
    if (!await confirmBox('Перемотати місяць?', 'Перемотати', { sub: `Пройде чотири тижні. Гра зупиниться сама, якщо прийде лист, що чекає вашого рішення, грошей лишиться менше ніж на 8 тижнів або закінчаться сили. За прогнозом, через місяць у вас буде близько ${money(fc.cash)}.` })) return;
    return lvRun('month', 4 * TICKS - L.tick, 90);
  }
}
function pickUpgrade() {
  const p = S.s.product;
  if (S.s.over) return;
  const cost = id => Math.ceil(S.feature(id).cost - (p.progress[id] || 0));
  const available = Object.keys(S.I.features).filter(id => !S.has(id) && !p.queue.includes(id))
    .sort((a,b) => cost(a) - cost(b));
  if (!available.length) return;
  const best = upgradeAdvice(S,available);
  available.unshift(...available.splice(available.indexOf(best.id),1));
  const options = available.map((id,i) => {
    const f = S.feature(id);
    return `<button type="button" data-upgrade="${i}" ${i === 0 ? 'class="recommended"' : ''}>${i === 0 ? adviceBadge(best.why) : ''}<b>${esc(f.t)}</b><span>${esc(f.desc || '')}</span><small>${cost(id)} ${plural(cost(id), "очко", "очки", "очок")} роботи</small></button>`;
  });
  const dialog = modal({ title:'Що покращимо?', cls:'city-dialog', html:
    `<p>Натисніть на картку, щоб додати завдання в чергу. Зіркою позначено пораду для вашого бізнесу.</p>
    ${S.s.flags.classic ? '' : '<p class="story-intro">🛠️ Місто додає 10 очок роботи щотижня, поки є завдання.</p>'}
    <div class="city-options">${options.slice(0,4).join('')}</div>
    ${options.length > 4 ? `<details class="city-report"><summary>Усі інші варіанти (${options.length-4})</summary><div class="city-options">${options.slice(4).join('')}</div></details>` : ''}` });
  dialog.el.addEventListener('click', e => {
    const button = e.target.closest('[data-upgrade]');
    if (!button) return;
    const id = available[Number(button.dataset.upgrade)];
    if (!id || p.queue.includes(id) || S.s.over) return;
    S.queue(id); save(); render();
    dialog.set(`<div class="story-result" role="status"><b>✓ ${esc(S.feature(id).t)}</b><p>Місце в черзі — ${p.queue.length}. Робота просунеться, коли завершиться тиждень.</p></div><button class="btn primary" data-md-close>До міста</button>`);
    dialog.$('.md-b button').focus();
  });
}

function adviceBadge(why) {
  return '<span class="rec-tag">★ Раджу</span><small class="rec-why">' + esc(why) + '</small>';
}
function openStory() {
  const story = cityStory(S), week = S.s.week;
  if (!story) return;
  const { symbol, title, body, options, picked } = story;
  const s = S.s, tired = s.founder.energy < 45, busy = s.product.queue.length > 0;
  const reasons = {
    rest: tired ? 'Енергії мало. Поверніть сили команді.' : 'Запас енергії допоможе в наступні тижні.',
    work: busy ? 'Завдання вже в черзі. Команда виконає їх швидше.' : 'Виберіть завдання цього тижня, щоб використати бонус.',
    quality: 'Краща якість допоможе зацікавити покупців.',
    crowd: s.product.launched ? 'Більше людей побачать ваш продукт.' : 'До запуску можна зібрати чергу охочих.',
  };
  const priority = [tired && 'rest', busy && 'work', s.product.quality < 65 && 'quality', 'crowd', 'quality', 'rest', 'work'];
  const recommended = priority.find(key => options.some(o => o.key === key));
  const intro = `<div class="story-intro"><span aria-hidden="true">${symbol}</span><p>${esc(body)}</p></div>`;
  const receipt = reward => `<div class="story-result" role="status"><b>✓ ${esc(reward.label)}</b><p>${esc(reward.effect)}</p></div><button class="btn primary" data-md-close>До міста</button>`;
  const html = intro + (picked ? receipt(picked) : `<p>Виберіть один подарунок. Обидва безкоштовні.</p><div class="city-options">${options.map((o,i) =>
    `<button type="button" data-reward="${i}" ${o.key === recommended ? 'class="recommended"' : ''}>${o.key === recommended ? adviceBadge(reasons[o.key]) : ''}<b>${esc(o.label)}</b><span>${esc(o.effect)}</span></button>`).join('')}</div><button class="btn ghost" data-md-close>Вирішу пізніше</button>`);
  const dialog = modal({ title, cls:'city-dialog', html });
  dialog.el.addEventListener('click', e => {
    const button = e.target.closest('[data-reward]');
    if (!button || S.s.week !== week) return;
    const choice = options[Number(button.dataset.reward)];
    if (!choice || !S.takeStory(choice.key, choice.label)) return;
    dialog.set(intro + receipt(S.s.flags.story));
    dialog.$('.md-b button').focus();
    save(); render();
  });
}

function replyNow() {
  const letter = pendingLetters(S)[0];
  if (!letter) return;
  const dialog = modal({ title:letter.title, cls:'city-dialog',
    html:`<div class="story-intro"><span aria-hidden="true">✉️</span><b>${esc(letter.from)}</b></div><p>${esc(letter.body)}</p>
      <div class="city-options">${letter.choices.map((c,i) => `<button type="button" data-response="${i}">${esc(c)}</button>`).join('')}</div>` });
  dialog.el.addEventListener('click', e => {
    const button = e.target.closest('[data-response]');
    if (!button || letter.chosen != null) return;
    const result = S.choose(letter.id, Number(button.dataset.response));
    if (result == null) return;
    const more = pendingLetters(S).length && !S.s.over;
    Object.assign(LV(), { note:'', noteGo:'', panel:'' });
    save(); render();
    if (S.s.over) { dialog.close(); ending(); return; }
    dialog.set(`<div class="story-result" role="status"><b>✓ ${esc(letter.choices[letter.chosen])}</b><p>${esc(result)}</p></div><button class="btn primary" data-md-close ${more ? 'data-act="replyNow"' : ''}>${more ? 'Наступний лист' : 'До міста'}</button>`);
    dialog.$('.md-b button').focus();
  });
}

function weekModal(rep) {
  const s = S.s, m = rep.money, r = rep.rec, d = rep.cashAfter - rep.cashBefore;
  const out = r.cost;
  const rw = S.runwayWeeks(), rwText = rw === Infinity ? '' : rw > 104 ? ' Грошей вистачить більше ніж на 2 роки.' : ` Грошей вистачить приблизно на ${Math.max(0, Math.floor(rw))} ${plural(Math.max(0, Math.floor(rw)), 'тиждень', 'тижні', 'тижнів')}.`;
  const result = r.rev - out;
  const say = r.pilotFee && !r.newPaid && !r.shopSales ? 'Замовник оплатив демонстрацію. Ви вже в плюсі! Наступна ціль — перший покупець.' : result > 0 ? 'Прибуток за тиждень — ' + money(result) + '! Спробуйте повторити цей результат.'
    : result === 0 ? 'Ви покрили всі витрати. Ще один продаж може дати прибуток.'
    : 'До окупності бракує ' + money(-result) + '. ' + (m.mkt ? 'Зменште бюджет реклами й оберіть безкоштовний фестиваль.' : 'Спробуйте фестиваль, щоб залучити більше людей.') + rwText;
  const letter = !s.over && pendingLetters(S)[0];
  const sales = r.shopSales ?? r.newPaid;
  const html = `<div class="city-score"><div><small>${result >= 0 ? 'Прибуток' : 'До окупності'}</small><b>${money(Math.abs(result))}</b></div><div><small>${r.shopSales != null ? 'Продажі' : 'Нові платні клієнти'}</small><b>${num(sales)}</b></div></div>
    <p class="wk-say">${icon(result >= 0 ? 'trend' : 'info', 18)} ${esc(say)}</p>
    ${letter ? `<p class="city-letter">✉️ ${esc(letter.title)}</p>` : ''}
    <details class="city-report"><summary>Куди пішли гроші й скільки прийшло людей</summary><div class="wk-cash"><div><small>Було</small><b>${money(rep.cashBefore)}</b></div>${icon('right', 22)}<div><small>Стало</small><b>${money(rep.cashAfter)}</b></div><span class="dl ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${money(Math.abs(d))}</span></div>
    <div class="mini-stats"><div><span>Виручка</span><b class="pos">${money(m.revenue)}</b></div><div><span>Витрати</span><b class="neg">${money(out)}</b></div>${m.invest ? `<div><span>Надходження</span><b class="pos">${money(m.invest)}</b></div>` : ''}<div><span>Відвідувачі</span><b>${num(r.visitors)}</b></div><div><span>${s.product.launched ? 'Нові користувачі' : 'Записалися в чергу'}</span><b>${num(r.signups)}</b></div><div><span>Нові платні</span><b>${num(r.newPaid)}</b></div><div><span>Пішли</span><b>${num(r.churned)}</b></div></div>
    </details>
    ${rep.built?.length ? `<p class="note ok">${icon('check', 16)} Розробка завершила: ${rep.built.map(f => esc(S.feature(f).t)).join(', ')}</p>` : ''}
    ${rep.notes.length ? `<details class="city-report"><summary>Поради й пояснення · ${rep.notes.length}</summary>${rep.notes.map(n => `<p class="note warn">${icon('info', 16)} ${esc(n)}</p>`).join('')}</details>` : ''}
    ${rep.events.filter(e => !letter || e.mail !== letter.id).map(e => `<p class="note">${icon('mail', 16)} <b>${esc(e.t)}</b> — ${esc(e.d)}</p>`).join('')}
    ${rep.broke ? `<p class="note bad">${icon('alert', 16)} Гроші закінчилися! Є 2 тижні, щоб урятувати компанію — подивіться пошту.</p>` : ''}
    ${!teacher && !rep.over && s.week - (s.flags.fileWeek ?? -1) >= 8 ? `<p class="note">${icon('save', 16)} <span>Ви давно не зберігали гру у файл. <button class="link" data-act="saveFile">Зберегти зараз</button></span></p>` : ''}
    ${rep.ach.length ? `<div class="wk-ach">${rep.ach.map(k => `<div class="ach on">${icon('star', 18)}<span><b>${esc(ACHIEVEMENTS[k].t)}</b><small>${esc(ACHIEVEMENTS[k].d)}</small></span></div>`).join('')}</div>` : ''}
    <div class="city-footer"><button class="btn primary" data-md-close ${letter ? 'data-act="replyNow"' : ''} autofocus>${rep.over ? 'Підсумки' : letter ? 'Вибрати відповідь' : `До міста · тиждень ${s.week + 1}`} ${icon('right', 16)}</button></div>`;
  modal({ title: `Тиждень ${rep.week + 1} завершено`, cls: 'week', html, onClose: () => { if (rep.over || S.s.over) ending(); } });
}
// презентація «Мій шлях» з'являється, коли пройдено всі десять етапів (або гру завершено)
function deckReady() { return !!S.s.over || stageInfo(S).allDone; }
async function downloadDeck(btn, archive = false) {
  if (teacher) return;
  if (!deckReady()) { toast('Презентація буде доступна, коли ви пройдете всі десять етапів.', 'bad'); return; }
  if (btn) btn.disabled = true;
  try {
    const f = await (archive ? deckArchive(S) : deckFile(S)), a = document.createElement('a'); a.href = URL.createObjectURL(f.blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast(archive ? 'Розпакуйте ZIP і відкрийте HTML-файл у браузері.' : `Презентація збережена: ${f.slides} слайдів. Відкрийте файл у браузері, F — на весь екран.`, 'good');
  } catch (e) { toast('Не вдалося зібрати презентацію. Спробуйте ще раз.', 'bad'); console.error(e); }
  finally { if (btn) btn.disabled = false; }
}
async function stopSim() {
  if (!simOn(S) || S.s.over) return;
  const ok = await confirmBox('Завершити симуляцію?', 'Завершити', { danger: true, sub: 'Гра зупиниться, ви побачите підсумок і зможете завантажити презентацію. Продовжити цю гру буде не можна, але можна почати нову.' });
  if (!ok) return;
  if (lvTimer) lvStop();
  S.s.over = { kind: 'stopped', week: S.s.week }; save(); render(); ending();
}
function ending() {
  const s = S.s; if (!s.over) return;
  const d = finaleData(S), [title] = finaleHead(d);
  modal({ title, cls: `finale ${s.over.kind}`, wide: true, html: finaleHtml(d),
    onOpen: api => { setTimeout(() => { const b = api.el.querySelector('.md-b'); if (b) b.scrollTop = 0; }, 60); api.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-act-end]'); if (!b) return;
      const k = b.dataset.actEnd;
      if (teacher && ['file','deck','image'].includes(k)) return;
      if (k === 'file') { saveFile(); return; }
      if (k === 'deck') { await downloadDeck(b); return; }
      if (k === 'image') {
        b.disabled = true;
        try { const blob = await finaleImage(d), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pidsumok-${(s.company.name || 'startup').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase()}.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
        finally { b.disabled = false; }
        return;
      }
      api.close(); if (k === 'report') C.go('report'); else startWizard();
    }); } });
}

/* ═════════ запуск симуляції ═════════ */
function startSim() {
  const info = stageInfo(S);
  if (!info.allDone) { toast('Симуляція відкриється, коли ви пройдете всі десять етапів.', 'bad'); return; }
  const miss = info.list.flatMap(st => st.opt.filter(x => !x.ok).map(x => ({ ...x, st: st.t })));
  const rows = miss.map(x => `<li><span><b>${esc(x.t)}</b><small>${esc(x.st)}</small></span><button class="btn sm" data-go="${esc(x.go)}">Зробити зараз</button></li>`).join('');
  modal({ title: 'Запуск симуляції', cls: 'simlaunch', html: `<p>Усі десять етапів пройдено. Після запуску піде час: кожен тиждень гра рахуватиме клієнтів, гроші й події, а ви ухвалюватимете рішення.</p>
    <h3 class="fmt-h">Який у вас бізнес?</h3><p class="sm muted">Від відповіді залежить, як виглядає й працює симуляція. Оберіть один варіант.</p>
    <div class="fmt" role="radiogroup" aria-label="Формат бізнесу">
      <button type="button" class="fmt-o" role="radio" aria-checked="false" data-fmt="online"><span class="fmt-t">${icon('laptop', 20)} Онлайн-бізнес</span><span class="fmt-d">Застосунок, сервіс, підписка. Клієнти приходять через інтернет, ви керуєте продуктом, серверами, рекламою й підтримкою.</span></button>
      <button type="button" class="fmt-o" role="radio" aria-checked="false" data-fmt="physical"><span class="fmt-t">${icon('building', 20)} Фізичний бізнес</span><span class="fmt-d">Магазин, кав’ярня, пристрої. Ви обираєте локацію й години роботи, замовляєте товар на склад, відкриваєте нові точки. Є оренда й запас.</span></button>
    </div>
    ${S.I.kind === 'hardware' ? `<p class="note">${icon('info', 16)} Ваша ідея, схоже, фізична: пристрій продається штуками, тож фізичний формат їй підходить найкраще.</p>` : ''}
    ${miss.length ? `<p class="launch-miss"><b>Ще не зроблено (необов’язково):</b> ці справи допоможуть у симуляції, їх можна зробити й потім.</p><ul class="miss-list">${rows}</ul>` : `<p class="note ok">${icon('check', 16)} Ви зробили навіть усі додаткові справи. Чудово!</p>`}
    <div class="row gap wrap"><button class="btn primary" data-launch disabled>${icon('rocket', 16)} Запустити симуляцію</button><button class="btn" data-md-close>Ще підготуюсь</button></div>`,
    onOpen: api => api.el.addEventListener('click', e => {
      const g = e.target.closest('[data-go]'); if (g) { api.close(); C.go(g.dataset.go); return; }
      const f = e.target.closest('[data-fmt]');
      if (f && !f.disabled) { api.el.querySelectorAll('[data-fmt]').forEach(x => { x.setAttribute('aria-checked', String(x === f)); x.classList.toggle('on', x === f); }); api.el.querySelector('[data-launch]').disabled = false; api.el.dataset.pick = f.dataset.fmt; return; }
      if (!e.target.closest('[data-launch]') || !api.el.dataset.pick) return;
      const fmt = api.el.dataset.pick; api.close(); S.s.flags.simStarted = true; S.s.flags.weekDone = false; S.s.flags.format = fmt;
      S.mail({ from: 'Наставниця Ірина', kind: 'mentor', title: 'Симуляція почалась!', body: 'Тепер ваш бізнес працює по-справжньому. Запускайте час кнопкою «Грати» або перемотуйте день, тиждень чи місяць. Ухвалюйте рішення в розділах (продукт, реклама, команда) і відповідайте на листи: гра зупиниться, коли знадобиться ваша увага.' });
      save(); ui.view = 'dash'; render();
      modal({ title: 'Як працює тиждень', cls: 'howto', html: `<ol class="howto-list"><li><b>Плануйте.</b> Клікніть на «${S.s.flags.format === 'physical' ? 'Офіс' : 'Штаб'}» і розподіліть години між продуктом, клієнтами, рекламою й відпочинком (гра запропонує готовий розподіл).</li><li><b>Керуйте містом.</b> ${S.s.flags.format === 'physical' ? 'Клікніть на будівлю: «Виробництво» вдосконалює товар і наймає людей, «Магазин» ставить ціну й керує локацією, «Склад» і «Доставка» дбають про запас, «Реклама» привертає покупців, а листи з рішеннями чекають в «Офісі».' : 'Клікніть на будівлю: «Розробка» будує функції й наймає людей, «Застосунок» ставить ціну й запускає продукт, «Маркетинг» веде рекламу, а листи з рішеннями чекають у «Штабі».'}</li><li><b>Запустіть час.</b> Кнопка «Грати» вмикає час, а «День», «Тиждень» і «Місяць» перемотують його. Гра сама зупиниться, коли прийде лист, мало грошей чи сил.</li></ol><p class="sm muted">Не поспішайте: перший тиждень можна витратити на розмови з клієнтами. Кнопки часу угорі справа.</p><div class="row"><button class="btn primary" data-md-close>Починаємо</button></div>` });
    }) });
}

/* ═════════ майстер старту ═════════ */
function teachGame(game,format,report=false) {
  lvReset();
  S = game;
  // У старих файлах частина полів плану містила один рядок замість списку.
  for (const key of ['solution','channels','metrics']) {
    const v = S.s.canvas[key];
    if (v && !Array.isArray(v)) S.s.canvas[key] = [v];
  }
  window.Startup.S = S;
  S.weekLimit = Infinity;
  coach.reset();
  for (const k of Object.keys(ui)) delete ui[k];
  ui.view = report ? 'report' : 'dash';
  Object.assign(S.s.flags,{simStarted:true,format:format || (S.I.kind==='hardware'?'physical':'online'),st9:STAGES.length-1});
  document.querySelector('.teacher-start')?.remove();
  $('.app').hidden = false;
  render();
  scrollTo(0,0);
}

function autoWeek() {
  try {
    const notes = teacher.plan(S);
    LV().tick = 0;
    weekCore(true);
    coach.record(S, notes);
    render();
    if (S.s.over) { lvStop(); ending(); }
  } catch (err) { lvStop(); reportError(err); }
}

function autoPlay(step) {
  if (lvTimer) lvStop();
  if (S.s.over) return;
  ui.more = false;
  ui.view = 'dash';
  LV().panel = LV().tool = '';
  LV().bOpen = false;
  LV().note = '';
  S.s.flags.weekDone = true;
  if (!step) {
    lvRun('teacher',Infinity,coach.delay());
    if (coach.notes.length) { render(); return; }
  }
  autoWeek();
}

function startWizard() {
  if (teacher) {
    lvReset();
    for (const key of Object.keys(ui)) delete ui[key];
    for (const id of ['top','tabs','road','main','coach']) setHtml($('#'+id),'');
    S = window.Startup.S = null;
    $('.app').hidden = true;
    const page = h(teacher.welcome());
    document.body.appendChild(page);
    page.addEventListener('click',e=>{
      const format = e.target.closest('[data-demo]')?.dataset.demo;
      if (format) { teachGame(teacher.demo(format),format); autoPlay(false); }
    });
    scrollTo(0,0);
    return;
  }
  const blankFeat = (core = false) => ({ name: '', desc: '', size: 'm', core, segs: [0] });
  const w = { step: 0, simple: true, idea: 'homework', name: '', group: '', bg: 'dev', company: '', color: IDEAS.homework.color, sym: 'spark', fff: false,
    c: { name: '', kind: 'app', scope: 'country', pitch: '', problem: '', unitCost: 400, batchMin: 20, leadTime: 1, segments: [{ name: '', arch: 'teens', size: '', price: '' }, { name: '', arch: 'parents', size: '', price: '' }], features: [blankFeat(true), blankFeat(), blankFeat()], competitors: [{ name: '', price: '', weak: '', segs: [0] }] } };
  // остання власна ідея зберігається в браузері: її можна доопрацювати й зіграти ще раз
  const blankC = JSON.parse(JSON.stringify(w.c));
  try { const saved = JSON.parse(localStorage.getItem(IDEA_KEY)); if (saved?.segments?.length && saved.features?.length) { w.c = { ...blankC, ...saved }; w.restored = true; } } catch { /* немає збереженої ідеї */ }
  const el = h('<div class="wizard" role="dialog" aria-modal="true" aria-label="Новий стартап"></div>');
  document.body.appendChild(el); document.body.classList.add('wz-on'); $('.app').inert = true;
  // на старті лише перший етап: ніша, ідея й ви. Бренд, гроші на розвиток і решта чекають на своїх етапах
  const steps = () => ['hello', 'idea', ...(w.idea === 'custom' ? ['cIdea', 'cSegs', 'cFeats'] : []), 'founder'];
  const TITLES = { hello: 'Вітаємо', idea: 'Ніша', cIdea: 'Ідея', cSegs: 'Клієнти', cFeats: 'Продукт', founder: 'Ви й компанія' };
  const TAG = { idea: 0, cIdea: 0, cFeats: 0, cSegs: 1, founder: 0 };
  const tag = k => `<p class="wz-stage"><b>Етап ${TAG[k] + 1}</b> · ${esc(STAGE_T[TAG[k]])}</p>`;
  let c = w.c;
  const units = () => KINDS[c.kind]?.base === 'hardware', perUnit = () => units() ? 'за штуку' : 'на місяць';
  const segNames = () => c.segments.map((x, i) => x.name.trim() || `Сегмент ${i + 1}`);
  const archSel = (i, v) => `<select class="inp" data-c="segments.${i}.arch" aria-label="Тип клієнтів">${Object.entries(ARCH).map(([k, a]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${esc(a.t)}</option>`).join('')}</select>`;
  const segChecks = (path, sel) => `<div class="wz-segs">${segNames().map((n, i) => `<label><input type="checkbox" data-c="${path}" value="${i}" ${sel.includes(i) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</div>`;
  const VIEW = {
    hello: () => `<div class="wz-hero">${icon('rocket', 46)}<h1>Симулятор стартапу</h1><p>Ви засновуєте компанію з нуля й проходите десять етапів. На кожному робите лише свою частину справи: спершу ніша й продукт, потім бренд, ціна, гроші, просування, команда, фриланс і платежі.</p><ol class="wz-route">${STAGE_T.map((t, i) => `<li><span>${i + 1}</span>${esc(t)}</li>`).join('')}</ol><p class="muted sm">Один хід — тиждень. Гра триває 2 роки, якщо раніше не закінчаться гроші. Усі люди й компанії вигадані.</p>
      <div class="wz-open"><button class="btn" data-act="openFile">${icon('open', 16)} Відкрити збережену гру з файлу</button><small class="muted">Або перетягніть файл .edvault на цю сторінку</small></div></div>`,
    idea: () => `${tag('idea')}<h2>Оберіть нішу й ідею</h2><div class="wz-ideas">${Object.entries(IDEAS).filter(([k]) => k !== 'custom').map(([k, x]) => `<button class="wz-idea ${w.idea === k ? 'on' : ''}" data-w="idea" data-v="${k}" style="--ic:${x.color}"><span class="wz-ic">${icon(x.icon, 26)}</span><b>${esc(x.t)}</b><p>${esc(x.pitch)}</p><small>${{ app: 'Застосунок', hardware: 'Пристрій («залізо»)', saas: 'Сервіс для бізнесу' }[x.kind]} · сегменти: ${Object.values(x.segments).map(g => g.short.toLowerCase()).join(', ')}</small></button>`).join('')}
      <button class="wz-idea own ${w.idea === 'custom' ? 'on' : ''}" data-w="idea" data-v="custom" style="--ic:#111827"><span class="wz-ic">${icon('bulb', 26)}</span><b>Своя ідея</b><p>Опишіть власний стартап: проблему, клієнтів, функції й конкурентів. А ринок покаже, чи праві ви.</p><small>Ваші припущення перевірятимуться інтерв'ю</small></button></div>`,
    cIdea: () => `${tag('cIdea')}<h2>Опишіть свою ідею</h2><div class="wz-ex" role="group" aria-label="Готові заготовки"><span class="muted sm">Немає ідеї? Візьміть заготовку й змініть під себе:</span>${EXAMPLES.map(x => `<button type="button" class="chip-btn" data-w="example" data-v="${x.id}">${esc(x.label)}</button>`).join('')}</div>${w.restored ? `<p class="note">${icon('info', 16)} <span>Ми відновили вашу попередню ідею — можна доопрацювати її. <button class="link" data-w="clearIdea">Почати з чистого аркуша</button></span></p>` : ''}<div class="wz-form">
      <label class="wz-f"><span>Назва ідеї</span><input class="inp" data-c="name" value="${esc(c.name)}" maxlength="40" placeholder="Наприклад: Обмін книжками між школярами" autofocus></label>
      <div class="wz-f"><span>Що це буде</span><div class="wz-kinds">${Object.entries(KINDS).map(([k, x]) => `<button class="opt ${c.kind === k ? 'on' : ''}" data-w="kind" data-v="${k}"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></button>`).join('')}</div></div>
      <label class="wz-f"><span>Яку проблему розв'язуєте (кілька слів)</span><input class="inp" data-c="problem" value="${esc(c.problem)}" maxlength="60" placeholder="Наприклад: пошук підручників і книжок"></label>
      <label class="wz-f"><span>Ідея одним-двома реченнями</span><textarea class="inp" rows="2" data-c="pitch" maxlength="220" placeholder="Застосунок, де школярі обмінюються підручниками й книжками з тими, хто живе поруч.">${esc(c.pitch)}</textarea></label>
      <div class="wz-f"><span>Де працюватимете</span><div class="wz-kinds">${Object.entries(SCOPES).map(([k, x]) => `<button class="opt ${c.scope === k ? 'on' : ''}" data-w="scope" data-v="${k}"><b>${esc(x.t)}</b></button>`).join('')}</div><small class="muted">Від цього залежить, скільки клієнтів узагалі може бути.</small></div>
      ${units() ? `<div class="wz-three"><label class="wz-f"><span>Собівартість однієї штуки, ₴</span><input class="inp" type="number" min="10" step="10" data-c="unitCost" value="${c.unitCost}"></label>
        <label class="wz-f"><span>Найменша партія, шт.</span><input class="inp" type="number" min="5" max="1000" step="5" data-c="batchMin" value="${c.batchMin}"></label>
        <label class="wz-f"><span>Скільки тижнів чекати партію</span><input class="inp" type="number" min="1" max="8" step="1" data-c="leadTime" value="${c.leadTime}"></label></div>` : ''}</div>`,
    cSegs: () => `${tag('cSegs')}<h2>Хто ваші клієнти?</h2><p class="muted sm">Опишіть 2–3 групи. Тип групи впливає на канали й на те, скільки такі клієнти зазвичай платять. Оцінки кількості й ціни необов'язкові — але наприкінці гри ви побачите, наскільки влучили.</p>
      <div class="wz-rows">${c.segments.map((x, i) => `<div class="wz-feat"><div class="wz-row"><input class="inp" data-c="segments.${i}.name" value="${esc(x.name)}" maxlength="40" placeholder="${['Наприклад: школярі 7–11 класів', 'Наприклад: батьки школярів', 'Наприклад: шкільні бібліотеки'][i]}" aria-label="Назва групи ${i + 1}">${archSel(i, x.arch)}${c.segments.length > 2 ? `<button class="ib" data-w="rmSeg" data-v="${i}" aria-label="Прибрати">${icon('x', 16)}</button>` : ''}</div>
        <div class="wz-two"><label class="wz-f sm"><span>Скільки таких клієнтів (ваша оцінка)</span><input class="inp" type="number" min="0" step="100" data-c="segments.${i}.size" value="${esc(x.size)}" placeholder="Наприклад: 5000"></label><label class="wz-f sm"><span>Скільки готові платити, ₴ ${perUnit()}</span><input class="inp" type="number" min="0" step="10" data-c="segments.${i}.price" value="${esc(x.price)}" placeholder="Наприклад: 150"></label></div></div>`).join('')}</div>
      ${c.segments.length < 3 ? `<button class="btn sm" data-w="addSeg">${icon('plus', 14)} Додати групу</button>` : ''}`,
    cFeats: () => `${tag('cFeats')}<h2>Що вмітиме перша версія?</h2><p class="muted sm">3–10 функцій. Позначте основну й кому, на вашу думку, кожна потрібна. Оплату, аналітику й сервери додамо самі.</p>
      <div class="wz-feats">${c.features.map((f, i) => `<div class="wz-feat"><div class="wz-row"><input class="inp" data-c="features.${i}.name" value="${esc(f.name)}" maxlength="40" placeholder="Назва функції" aria-label="Функція ${i + 1}"><select class="inp" data-c="features.${i}.size" aria-label="Складність">${Object.entries(SIZES).map(([k, z]) => `<option value="${k}" ${f.size === k ? 'selected' : ''}>${z.t} (${z.cost} оч.)</option>`).join('')}</select>${c.features.length > 3 ? `<button class="ib" data-w="rmFeat" data-v="${i}" aria-label="Прибрати">${icon('x', 16)}</button>` : ''}</div>
        <input class="inp sm-w" data-c="features.${i}.desc" value="${esc(f.desc)}" maxlength="90" placeholder="Коротко: що вона робить (необов'язково)" aria-label="Опис функції ${i + 1}">
        <div class="wz-row2"><label class="core"><input type="radio" name="core" data-c="core" value="${i}" ${f.core ? 'checked' : ''}> Основна</label><span class="muted sm">Кому потрібна:</span>${segChecks(`features.${i}.segs`, f.segs)}</div></div>`).join('')}</div>
      ${c.features.length < 10 ? `<button class="btn sm" data-w="addFeat">${icon('plus', 14)} Додати функцію</button>` : ''}
      ${(() => { const l = ideaCheck(c).filter(x => x.lvl === 'warn' && /функц|Проблем|груп/i.test(x.t)); return l.length ? `<div class="wz-later">${icon('bulb', 18)}<div><b>Підказки наставниці</b><ul>${l.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul></div></div>` : ''; })()}`,
    founder: () => `${tag('founder')}<h2>Хто ви і як називається компанія?</h2><div class="wz-two"><label class="wz-f"><span>Ваше ім'я та прізвище</span><input class="inp" data-w="name" value="${esc(w.name)}" placeholder="Наприклад, Олена Коваль" maxlength="40" autofocus></label><label class="wz-f"><span>Клас або група <small class="muted">(необов'язково)</small></span><input class="inp" data-w="group" value="${esc(w.group)}" placeholder="Наприклад, 9-Б" maxlength="20"></label></div>
      <label class="wz-f"><span>Назва компанії</span><input class="inp" data-w="company" value="${esc(w.company)}" placeholder="Наприклад, ${{ homework: 'Зрозумій', plant: 'Полий-ка', english: 'Speakly', booking: 'Записатись', custom: 'Моя компанія' }[w.idea]}" maxlength="24"></label>
      <div class="wz-f"><span>Ваш досвід</span></div><p class="sm muted wz-sub">Він визначає, що вам вдається найкраще. Обрати можна лише одне.</p><div class="wz-bgs">${Object.entries(BACKGROUNDS).map(([k, b]) => `<button class="wz-bg ${w.bg === k ? 'on' : ''}" data-w="bg" data-v="${k}">${icon(b.icon, 24)}<b>${b.t}</b><small>${b.desc}</small></button>`).join('')}</div>
      <div class="wz-later">${icon('info', 18)}<div><b>Початок: ${money(150000)} власних заощаджень.</b><p>Решту ви зробите на своїх етапах: логотип і стиль — на етапі 2, гроші від родини й інвесторів — на етапі 5. Простий чи повний режим гри можна змінити в меню «Ще».</p></div></div>`,
  };
  const check = {
    cIdea: () => !c.name.trim() ? ['Придумайте назву ідеї', 'name'] : c.problem.trim().length < 3 ? ['Опишіть проблему кількома словами', 'problem'] : c.pitch.trim().length < 10 ? ['Опишіть ідею хоча б одним реченням', 'pitch'] : null,
    cSegs: () => c.segments.filter(x => x.name.trim()).length < 2 ? ['Назвіть щонайменше дві групи клієнтів', 'segments.0.name'] : null,
    cFeats: () => c.features.filter(f => f.name.trim()).length < 3 ? ['Потрібно щонайменше три функції', 'features.0.name'] : !c.features.some(f => f.core && f.name.trim()) ? ['Позначте основну функцію', null] : null,
    founder: () => !w.name.trim() ? ['Введіть своє ім\'я', null] : !w.company.trim() ? ['Придумайте назву компанії', 'company'] : null,
  };
  // жива картка компанії: змінюється, поки учень обирає й вводить
  const prevHtml = () => {
    const I = IDEAS[w.idea], own = w.idea === 'custom', col = own ? '#374151' : I.color, bg = BACKGROUNDS[w.bg];
    const title = own ? (c.name.trim() || 'Ваша власна ідея') : I.t, nm = w.company.trim();
    return `<div class="wzp-top" style="--pc:${col}"><span class="wzp-k">Ваша компанія</span>${logo({ color: col, sym: own ? 'bulb' : I.icon }, 76)}<b class="${nm ? '' : 'wzp-ph'}">${esc(nm || 'Назва компанії')}</b><small>${esc(title)}</small></div>
      <dl class="wzp-f"><div><dt>Засновник</dt><dd class="${w.name.trim() ? '' : 'wzp-ph'}">${esc(w.name.trim() || 'Ваше ім’я')}${w.group.trim() ? ` · ${esc(w.group.trim())}` : ''}</dd></div>
        <div><dt>Досвід</dt><dd>${esc(bg.t)}</dd></div><div><dt>Власні гроші на старті</dt><dd>${money(150000)}</dd></div><div><dt>Шлях</dt><dd>10 етапів, до 2 років гри</dd></div></dl>`;
  };
  const upPrev = () => { const a = el.querySelector('.wz-prev'); if (a) fill(a, prevHtml()); };
  const draw = () => {
    const st = steps(), key = st[w.step];
    fill(el, `<div class="wz-card ${key === 'hello' ? 'solo' : ''}"><div class="wz-main"><div class="wz-steps">${st.map((k, i) => `<span class="${i === w.step ? 'on' : i < w.step ? 'done' : ''}"><i>${i < w.step ? icon('check', 14) : i + 1}</i><small>${TITLES[k]}</small></span>`).join('')}</div>
      <div class="wz-body">${VIEW[key]()}</div>
      <div class="wz-nav">${w.step ? `<button class="btn" data-w="back">${icon('left', 16)} Назад</button>` : S ? `<button class="btn ghost" data-w="cancel">Скасувати</button>` : '<span></span>'}<button class="btn primary lg" data-w="next">${w.step === st.length - 1 ? `${icon('rocket', 18)} Заснувати компанію` : `Далі ${icon('right', 16)}`}</button></div></div><aside class="wz-prev" aria-label="Ваша компанія" aria-live="polite">${prevHtml()}</aside></div>`);
    el.querySelector('[autofocus]')?.focus();
  };
  const setPath = (path, v) => { const ks = path.split('.'); let o = c; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks.at(-1)] = v; };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return;
    const k = b.dataset.w, st = steps();
    if (k === 'idea') { w.idea = b.dataset.v; if (IDEAS[w.idea] && w.idea !== 'custom') w.color = IDEAS[w.idea].color; }
    else if (k === 'kind') { c.kind = b.dataset.v; if (c.kind === 'hardware' && c.batchMin < 100) Object.assign(c, { batchMin: 100, leadTime: 3 }); if (c.kind === 'goods' && c.batchMin >= 100) Object.assign(c, { batchMin: 20, leadTime: 1, unitCost: Math.min(c.unitCost, 150) }); }
    else if (k === 'scope') c.scope = b.dataset.v;
    else if (k === 'mode') w.simple = b.dataset.v === 'simple';
    else if (k === 'example') { const x = EXAMPLES.find(z => z.id === b.dataset.v); if (x) { w.c = c = { ...JSON.parse(JSON.stringify(blankC)), ...JSON.parse(JSON.stringify(x)) }; delete c.id; delete c.label; w.restored = false; } }
    else if (k === 'clearIdea') { w.c = c = JSON.parse(JSON.stringify(blankC)); w.restored = false; try { localStorage.removeItem(IDEA_KEY); } catch { /* приватний режим */ } }
    else if (k === 'addSeg') c.segments.push({ name: '', arch: 'adults', size: '', price: '' });
    else if (k === 'rmSeg') { const i = +b.dataset.v; c.segments.splice(i, 1); for (const f of [...c.features, ...c.competitors]) f.segs = f.segs.filter(x => x !== i).map(x => x > i ? x - 1 : x); }
    else if (k === 'addFeat') c.features.push(blankFeat());
    else if (k === 'rmFeat') { const was = c.features[+b.dataset.v].core; c.features.splice(+b.dataset.v, 1); if (was) c.features[0].core = true; }
    else if (k === 'addComp') c.competitors.push({ name: '', price: '', weak: '', segs: [] });
    else if (k === 'rmComp') c.competitors.splice(+b.dataset.v, 1);
    else if (k === 'bg') w.bg = b.dataset.v;
    else if (k === 'color') w.color = b.dataset.v;
    else if (k === 'sym') w.sym = b.dataset.v;
    else if (k === 'back') w.step--;
    else if (k === 'cancel') { el.remove(); document.body.classList.remove('wz-on'); $('.app').inert = false; return; }
    else if (k === 'next') {
      const err = check[st[w.step]]?.();
      if (err) { toast(err[0], 'bad'); (el.querySelector(err[1] === 'company' ? '[data-w="company"]' : err[1] ? `[data-c="${err[1]}"]` : '[data-w="name"]'))?.focus(); return; }
      if (w.step === st.length - 1) {
        // порожні групи клієнтів відкидаємо, а посилання функцій і конкурентів на групи перенумеровуємо
        const seedComp = (list, n) => list.length ? list : [{ name: 'Роблять усе вручну', price: 0, weak: 'довго й незручно', segs: Array.from({ length: n }, (_, i) => i) }];
        const keep = c.segments.map((x, i) => x.name.trim() ? i : -1).filter(i => i >= 0), remap = a => a.map(i => keep.indexOf(i)).filter(i => i >= 0);
        const custom = w.idea === 'custom' ? { ...c, segments: keep.map(i => c.segments[i]), features: c.features.filter(f => f.name.trim()).map(f => ({ ...f, segs: remap(f.segs) })), competitors: seedComp(c.competitors.filter(x => x.name.trim()).map(x => ({ ...x, segs: remap(x.segs) })), keep.length) } : null;
        if (custom) try { localStorage.setItem(IDEA_KEY, JSON.stringify(c)); } catch { /* сховище недоступне */ }
        S = newGame({ idea: w.idea === 'custom' ? 'homework' : w.idea, founder: w.name.trim(), group: w.group.trim(), bg: w.bg, company: w.company.trim(), color: w.color, sym: w.sym, fff: false, custom });
        S.s.flags.simple = w.simple;
        S.s.flags.simStarted = false; // спершу підготовка (десять етапів), потім симуляція
        lvReset();
        el.remove(); document.body.classList.remove('wz-on'); ui.view = 'dash'; render(); window.Startup.S = S;
        return;
      }
      w.step++;
    } else return;
    draw();
  });
  el.addEventListener('input', e => {
    const t = e.target, k = t.dataset.w, p = t.dataset.c;
    if (k === 'name' || k === 'company' || k === 'group') { w[k] = t.value; upPrev(); }
    else if (p && t.type !== 'checkbox' && t.type !== 'radio' && t.tagName !== 'SELECT') { setPath(p, t.type === 'number' ? +t.value : t.value); if (p === 'name') upPrev(); }
  });
  el.addEventListener('change', e => {
    const t = e.target, p = t.dataset.c; if (!p) return;
    if (p === 'core') { c.features.forEach((f, i) => f.core = i === +t.value); return; }
    if (t.type === 'checkbox') { const ks = p.split('.'), arr = c[ks[0]][+ks[1]].segs, v = +t.value; c[ks[0]][+ks[1]].segs = t.checked ? [...new Set([...arr, v])] : arr.filter(x => x !== v); return; }
    if (t.tagName === 'SELECT') { setPath(p, t.value); if (p.includes('.name') || p.endsWith('arch')) return; }
    if (p.startsWith('segments') && p.endsWith('.name')) return;
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio])')) el.querySelector('[data-w="next"]')?.click(); });
  draw();
}

/* ═════════ події ═════════ */
// розділ із наступного етапу: не відкривається, доки не пройдено поточний
function askUnlock(v) {
  const st = viewStage(v);
  toast(`«${VIEWS[v].t}» відкриється на етапі ${st + 1} «${STAGES[st].t}», коли ви пройдете попередні етапи`, 'bad');
}
document.addEventListener('click', e => {
  const t = e.target.closest('.term'); if (t) { e.preventDefault(); termPop(t); return; }
  if (ui.more && !e.target.closest('.more-w')) closeMore();
  const a = e.target.closest('[data-act]'); if (!a || a.disabled) return;
  if (a.dataset.act === 'openFile') return openFile();
  if (!S) return;
  const k = a.dataset.act;
  if (teacher) {
    if (['saveFile','deck','print'].includes(k) || ['dlSvg','dlPng'].includes(a.dataset.do)) return;
    if (k === 'autoSpeed') {
      coach.setSpeed(Number(a.dataset.speed));
      if (LV().kind === 'teacher') {
        clearInterval(lvTimer);
        lvTimer = setInterval(lvTick,coach.delay());
      }
      topbar();
      return;
    }
    if (k === 'autoBack' || k === 'autoNext') {
      if (lvTimer) lvStop();
      coach.move(k === 'autoBack' ? -1 : 1,TICKS);
      topbar();
      return;
    }
    if (k === 'autoExplain') {
      if (lvTimer) lvStop();
      teacher.explain(coach);
      return;
    }
    if (k === 'autoPlay') return LV().kind === 'teacher' ? lvStop() : autoPlay(false);
    if (k === 'autoStep') return autoPlay(true);
    if (LV().kind === 'teacher') {
      lvStop();
      if (k === 'liveToggle') return;
    }
  }
  if (k === 'buyRival') {
    if (lvTimer) lvStop();
    const game = S, deal = S.rivals().find(c=>c.id===Number(a.dataset.id));
    if (!deal || deal.owned || S.s.over || S.s.cash < deal.cost) return;
    const price = n => Math.round(n).toLocaleString('uk-UA')+' ₴';
    return confirmBox('Викупити «'+deal.name+'»?', 'Викупити', {
      sub:'Сплатите '+price(deal.cost)+'. Залишиться '+price(S.s.cash-deal.cost)+'. Будівля стане вашою, а до базового потоку додасться 6%. Скасувати угоду після оплати не можна.'
    }).then(ok=>{
      if (!ok || game!==S) return;
      if (!S.buyRival(deal.id)) return toast('Угода недоступна. Перевірте залишок коштів.', 'bad');
      save(); render(); toast('«'+deal.name+'» у вашій команді! +6% до базового потоку.', 'good');
    });
  }
  if (k === 'endWeek') return liveFf('week');
  if (k === 'liveFf') return liveFf(a.dataset.n);
  if (k === 'liveToggle') { if (LV().run !== 'pause') return lvStop(); if (!lvCan()) return; S.s.flags.weekDone = true; return lvRun('play', Infinity, 1200); }
  if (k === 'startSim') { ui.more = false; topbar(); return startSim(); }
  if (k === 'deck') { ui.more = false; topbar(); return downloadDeck(null, true); }
  if (k === 'stopSim') { ui.more = false; topbar(); return stopSim(); }
  if (k === 'more') { ui.more = !ui.more; topbar(); return; }
  if (k === 'simple') { S.s.flags.simple = !isSimple(S); ui.more = false; render(); toast(isSimple(S) ? 'Простий режим: складні розрахунки й необов\'язкові розділи сховано' : 'Повний режим: відкрито всі розрахунки й розділи', 'good'); return; }
  if (a.closest('.cb') && (k === 'hrs' || k === 'autoHours')) S.s.flags.cityHours = S.s.week;
  if (k === 'autoHours') return C.suggestHours();
  if (k === 'tab') {
    const tb = TABS.find(x => x[0] === a.dataset.k), info = stageInfo(S), last = ui.tabLast?.[tb[0]];
    const v = last && isOpen(S, last, info) ? last : tb[3].find(x => isOpen(S, x, info));
    if (v) C.go(v); else askUnlock(tb[3][0]);
    return;
  }
  if (k === 'stage') { const i = a.dataset.i, st = stageInfo(S); ui.stage = i != null && +i >= 0 && +i <= st.reached && +i !== st.cur ? +i : null; C.go('dash'); return; } // можна переглядати й повертатися до відкритих етапів
  if (k === 'locked') return askUnlock(a.dataset.to);
  if (k === 'saveFile') return saveFile();
  if (k === 'newGame') return confirmBox('Почати нову гру?', 'Почати заново', { danger: true, sub: 'Поточна компанія буде втрачена.' }).then(ok => { if (ok) startWizard(); });
  const fn = ACTS[k]; if (fn) { try { fn(C, a, e); } catch (err) { reportError(err); } save(); }
});
document.addEventListener('input', e => { const el = e.target.closest('[data-in]'); if (!el || !S) return; const fn = INS[el.dataset.in]; if (fn && (el.type === 'range' || el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'search' || !el.type || el.type === 'number')) fn(C, el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-in]'); if (!el || !S) return; const fn = INS[el.dataset.in]; if (!fn) return; if (el.type === 'range') { save(); render(); return; } if (el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT') fn(C, el, e); else if (el.tagName === 'TEXTAREA' || el.type === 'text') { save(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeMore(); if (teacher && S && LV().kind === 'teacher') lvStop(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (S && !document.querySelector('.wizard')) saveFile(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); openFile(); }
});
// файл збереження можна просто перетягнути на сторінку
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); document.body.classList.add('drop-on'); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop-on'); });
document.addEventListener('drop', e => { const f = e.dataTransfer?.files?.[0]; document.body.classList.remove('drop-on'); if (!f) return; e.preventDefault(); readFile(f); });

/* ═════════ помилки: гра не мертвіє, користувач бачить, що робити ═════════ */
let lastErr = 0;
function reportError(err) {
  console.error(err);
  if (Date.now() - lastErr < 4000) return; // не засипаємо повідомленнями
  lastErr = Date.now();
  if (teacher) { if (lvTimer) lvStop(); return toast('Помилка демонстрації. Спробуйте відкрити файл повторно.', 'bad'); }
  toast('Щось пішло не так. Прогрес збережено, можна продовжити. Якщо повторюється, збережіть гру у файл.', 'bad');
}
addEventListener('error', e => reportError(e.error || e.message));
addEventListener('unhandledrejection', e => reportError(e.reason));

// збереження не читається: показуємо вихід замість порожньої сторінки
/* ═════════ дві вкладки з однією грою ═════════
   Якщо збереження змінила інша вкладка, ця більше не пише в сховище, доки учень не обере: узяти зміни звідти чи лишитися тут. */
addEventListener('storage', e => {
  if (teacher || e.key !== KEY || e.storageArea !== localStorage || stale || !S) return;
  stale = true;
  const bar = h(`<div class="stale-bar" role="alertdialog" aria-label="Гра відкрита у двох вкладках"><p><b>Гра змінилася в іншій вкладці.</b> Щоб не затерти прогрес, ця вкладка поки не зберігає.</p><div class="row gap wrap"><button class="btn primary" data-stale="reload">Узяти зміни з іншої вкладки</button><button class="btn" data-stale="keep">Лишитися тут і перезаписати</button></div></div>`);
  document.body.appendChild(bar);
  bar.addEventListener('click', ev => { const b = ev.target.closest('[data-stale]'); if (!b) return; if (b.dataset.stale === 'reload') location.reload(); else { stale = false; bar.remove(); save(); toast('Збереження знову працює з цієї вкладки.', 'good'); } });
  bar.querySelector('button')?.focus();
});

function recovery() {
  const el = $('#main') || document.body;
  $('#top') && fill($('#top'), '');
  let bak = null; try { const raw = localStorage.getItem(BAK_KEY); if (raw && okState(JSON.parse(raw).s)) bak = raw; } catch { /* немає резервної копії */ }
  fill(el, `<div class="recovery">${failCard('Збережену гру не вдалося відкрити', 'Файл у браузері пошкоджений або створений іншою версією гри. Його копію збережено, нічого не втрачено. Оберіть, що робити далі.', `<div class="row gap wrap">${bak ? `<button class="btn primary" data-rec="backup">${icon('undo', 16)} Відновити гру на початок минулого тижня</button>` : ''}<button class="btn primary" data-rec="file">${icon('open', 16)} Відкрити гру з файлу</button><button class="btn" data-rec="download">${icon('save', 16)} Завантажити пошкоджене збереження</button><button class="btn" data-rec="new">Почати нову гру</button></div>`)}</div>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-rec]'); if (!b) return;
    if (b.dataset.rec === 'backup') { try { localStorage.setItem(KEY, bak); location.reload(); } catch { toast('Не вдалося відновити: немає місця в браузері.', 'bad'); } }
    else if (b.dataset.rec === 'file') openFile();
    else if (b.dataset.rec === 'download') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([broken], { type: 'application/json' })); a.download = 'edvault-startup-poshkodzhene.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    else if (b.dataset.rec === 'new') { broken = null; fill(el, ''); startWizard(); }
  });
}

installEx(C);
window.Startup = { S, C, get sim() { return S; } };
if (S) { try { render(); } catch (e) { console.error(e); S = null; broken = broken || localStorage.getItem(KEY); recovery(); } } else if (broken) recovery(); else startWizard();
$('#boot')?.remove();
if (migrated === 'ok') setTimeout(() => toast('Вашу збережену гру зі старої адреси перенесено', 'good'), 400);
else if (migrated === 'exists') setTimeout(() => toast('Тут уже є збережена гра, стару не чіпали. Її можна відкрити з файлу.', ''), 400);
