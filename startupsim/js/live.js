// Симулятор стартапу · «Живе місто»: головна в режимі симуляції. Час іде: компанія працює, клієнти приходять різними
// каналами, день змінюється вечором. Картинку міста малює city.js. Тут лише розмітка (без DOM), таймери й перемотування живуть в app.js.
import { esc } from './ui.js';
import { icon } from './icons.js';
import { money, num, sum, PILOT_WEEKS, PILOT_PROFIT } from './sim.js';
import { cityMarkup, paintCity } from './city.js';
import { buildingPanel } from './bpanel.js';
import { BUILD, buildTypes, buildCost, builds, MAX_LVL, phys, ownStock } from './physical.js';
import { adventure, missionsCard, weeklyBonuses } from './missions.js';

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

// мініатюри споруд для панелі будівництва
const BICON = {
  ad: '<svg viewBox="0 0 48 40" aria-hidden="true"><rect x="9" y="22" width="3" height="14" fill="#6b6f78"/><rect x="36" y="22" width="3" height="14" fill="#6b6f78"/><rect x="4" y="5" width="40" height="19" rx="2" fill="#e8505b" stroke="#1c1c1c" stroke-width="2"/><rect x="4" y="5" width="40" height="8" fill="#f08a3a"/></svg>',
  cafe: '<svg viewBox="0 0 48 40" aria-hidden="true"><rect x="6" y="14" width="36" height="22" rx="2" fill="#e8b86b" stroke="#1c1c1c" stroke-width="2"/><path d="M4 14h40l-4-9H8z" fill="#2f8f83" stroke="#1c1c1c" stroke-width="2"/><rect x="12" y="20" width="14" height="10" fill="#cfe8f7" stroke="#1c1c1c" stroke-width="1.5"/><rect x="31" y="20" width="7" height="16" fill="#5b3a22"/></svg>',
  store: '<svg viewBox="0 0 48 40" aria-hidden="true"><rect x="4" y="12" width="40" height="24" rx="2" fill="#b4bac4" stroke="#1c1c1c" stroke-width="2"/><path d="M2 12 24 3l22 9z" fill="#8a909a" stroke="#1c1c1c" stroke-width="2"/><rect x="10" y="20" width="12" height="16" fill="#9aa3b0" stroke="#1c1c1c" stroke-width="1.5"/><rect x="26" y="20" width="12" height="16" fill="#9aa3b0" stroke="#1c1c1c" stroke-width="1.5"/></svg>',
  work: '<svg viewBox="0 0 48 40" aria-hidden="true"><rect x="31" y="3" width="7" height="18" fill="#8b6f5a" stroke="#1c1c1c" stroke-width="2"/><rect x="4" y="16" width="40" height="20" rx="2" fill="#c98d5a" stroke="#1c1c1c" stroke-width="2"/><rect x="9" y="21" width="9" height="7" fill="#fbe0b0" stroke="#1c1c1c" stroke-width="1.5"/><rect x="24" y="22" width="12" height="14" fill="#5b3a22"/></svg>',
};
// панель будівництва під картою міста (лише фізичний формат): тут вибирають, що ставити
function buildBar(S, L) {
  const have = builds(S).items.length, tool = L.tool || '';
  return `<section class="bb" aria-label="Будівництво міста"><header class="bb-h"><b>Будівництво</b><span>${tool ? `Натисніть на вільну ділянку або скористайтеся кнопкою під картками.` : 'Виберіть споруду, а потім вільну ділянку. Темніший помаранчевий колір на карті означає вищий попит.'}</span>
    <button type="button" class="btn sm bb-heat" data-act="bHeat" aria-pressed="${!!L.heat}">Карта попиту</button></header>
    <div class="bb-c" role="group" aria-label="Споруди">${buildTypes(S).map(k => { const c = buildCost(S, k), can = S.s.cash >= c; return `<button type="button" class="bb-i${tool === k ? ' on' : ''}" data-act="bTool" data-k="${k}" aria-pressed="${tool === k}" ${can || tool === k ? '' : 'disabled'}><span class="bb-ic">${BICON[k]}</span><b>${esc(BUILD[k].t)}</b><small>${esc(BUILD[k].d)}</small><em>${money(c)}</em></button>`; }).join('')}</div>
    ${tool ? `<div class="bb-a"><button type="button" class="btn sm" data-act="bBest">Поставити на найкращу ділянку</button><button type="button" class="btn sm" data-act="bTool" data-k="${tool}">Скасувати</button></div>` : ''}
    ${have ? `<p class="bb-n">Збудовано: ${have}. Клацніть по споруді на карті, щоб покращити або знести.</p>` : ''}</section>`;
}

// картка будівлі прямо на карті: ті самі дії, що й раніше, але поруч із будівлею, а не в бічній колонці
function popCard(S, L) {
  const p = L.pos || { x: .5, y: .35 }, x = Math.round(Math.min(.95, Math.max(.05, p.x)) * 1000) / 10, y = Math.round(Math.min(.95, Math.max(.05, p.y)) * 1000) / 10;
  return `<div class="lv-pop ${x > 52 ? 'l' : 'r'}">${buildingPanel(S, L.panel, L.branch)}</div>`;
}

// Одна підказка за поточним станом гри. Після повернення зі збереження
// гравець продовжує з того кроку, до якого вже дійшов.
function firstSaleGuide(S) {
  const s = S.s, p = s.product, physical = s.flags.format === 'physical';
  if (s.over || s.dismissed?.firstSaleGuide) return '';
  const shop = physical && ownStock(S);
  const sold = shop
    ? s.history.some(w => (w.shopSales ?? w.newPaid) > 0 && w.rev > 0)
    : S.segIds.some(k => s.users[k].paidEver > 0 || s.users[k].paid > 0);
  if (sold) return '';

  function hint(text, label, action, key) {
    const button = label ? `<button type="button" class="btn sm primary" data-act="${action}" data-${action === 'go' ? 'to' : 'k'}="${key}">${esc(label)}</button>` : '';
    return `<section class="card" aria-label="До першого продажу"><h2>До першого продажу</h2><p>${esc(text)}</p><div class="row gap wrap">${button}<button type="button" class="btn sm ghost" data-act="dismissTip" data-id="firstSaleGuide">Сховати підказки</button></div></section>`;
  }
  const advance = text => hint(text + ' Натисніть «Тиждень» угорі екрана.');
  if (pendingLetters(S).length) return hint('Відкрийте лист і виберіть відповідь. Потім можна продовжити тиждень.', physical ? 'Відкрити офіс' : 'Відкрити штаб', 'bp', 'hq');
  if (!p.launched) {
    if (S.canLaunch()) return hint('Перша функція готова. У розділі «Продукт» натисніть «Запустити першу версію».', 'До запуску', 'go', 'product');
    if (p.queue.length) return advance('Перша функція вже в черзі. Команда працює над нею щотижня.');
    return hint('У списку «Можна додати» виберіть одну функцію й натисніть «У роботу».', physical ? 'Відкрити виробництво' : 'Відкрити розробку', 'bp', 'dev');
  }
  if (S.modelOf(s.target) === 'free') return hint('Зараз користувачі отримують продукт безкоштовно. Для продажів виберіть у розділі «Ціна» модель із платною пропозицією.', 'Обрати модель', 'go', 'pricing');
  const needed = !S.hasFlag('pay') ? Object.keys(S.I.features).find(k => S.feature(k).pay) : S.seg().b2b && S.missingReq()[0];
  if (needed) {
    const name = S.feature(needed).t;
    if (p.queue.includes(needed)) return advance('У черзі є «' + name + '». Дочекайтеся завершення розробки.');
    return hint('Для продажів потрібна функція «' + name + '». У розділі «Продукт» натисніть біля неї «У роботу».', 'До функцій', 'go', 'product');
  }
  if (s.company.form === 'none') return hint('Щоб приймати оплату, відкрийте «Фінанси» й зареєструйте ФОП або ТОВ у блоці «Форма компанії».', 'Відкрити фінанси', 'go', 'finance');
  if (S.I.kind === 'hardware' && s.stock.units < (S.seg().units || 1)) {
    if (s.stock.orders.length) return advance('Партія пристроїв у дорозі. Дату прибуття видно у фінансах.');
    return hint('Для першого замовлення потрібні пристрої. У блоці «Склад і виробництво» оберіть розмір партії й замовте її.', 'До закупівлі', 'go', 'finance');
  }
  if (shop && phys(S).stock <= 0) {
    if (phys(S).incoming) return advance('Товар уже в дорозі. Дочекайтеся поставки.');
    return hint('На складі закінчився товар. Оберіть кількість у блоці «Замовити партію».', 'Відкрити склад', 'bp', 'srv');
  }
  if (!s.price[s.target] || S.priceF(s.target) < .3) return hint('Перевірте ціну для своєї аудиторії. Встановіть додатну ціну й подивіться, скільки клієнтів готові платити.', physical ? 'Відкрити магазин' : 'Відкрити застосунок', 'bp', 'app');
  if (!s.history.at(-1)?.visitors && !s.mkt.ads && !s.mkt.bloggers && !s.mkt.events) return hint('Залучіть перших відвідувачів. Спробуйте один канал просування, потім натисніть «Тиждень». Бюджет реклами списується щотижня.', physical ? 'Відкрити рекламу' : 'Відкрити маркетинг', 'bp', 'mkt');
  return advance(S.seg().b2b ? 'Організаціям потрібен час на рішення. Перевіряйте нові заявки й платних клієнтів у тижневому звіті.' : 'Продукт готовий до продажів. У тижневому звіті перевірте, скільки відвідувачів стали покупцями.');
}

// Необов’язкова пригода тижня не займає місце листа й не зупиняє час.
const stories = [
  ['🎨','Конкурс наліпок','Діти намалювали наліпки для вашого бренду. Куди їх додамо?', 'Подарувати гостям','crowd','Прикрасити продукт','quality'],
  ['🎤','Ефір шкільного радіо','Ведуча запрошує команду в студію. Про що поговоримо?', 'Запросити слухачів','crowd','Записати відгуки','quality'],
  ['🤖','Робот на стажуванні','Маленький робот має один заряд батареї. Що йому доручимо?', 'Допомогти майстрам','work','Підмінити команду','rest'],
  ['🌳','День у парку','У парку звільнилась галявина. Як проведемо суботу?', 'Влаштувати пікнік','rest','Показати товар','crowd'],
  ['🔍','Клуб детективів','Юні детективи готові дослідити ваш продукт. З чого почнемо?', 'Перевірити зручність','quality','Зібрати нові ідеї','work'],
  ['🎬','Знімаємо кіно','Маємо камеру й годину на зйомку. Що знімемо?', 'Веселу рекламу','crowd','Комедію для колег','rest'],
  ['🛠️','Гості з майстерні','Майстри прийшли з валізою інструментів. Де потрібна допомога?', 'Зібрати новинку','work','Поліпшити деталі','quality'],
  ['🎈','День міста','На головній площі почалось свято. Куди підемо?', 'На парад із прапором','crowd','На концерт разом','rest'],
  ['🐾','Кіт в офісі','До вас завітав пухнастий гість. Що зробимо на перерві?', 'Погратися з котом','rest','Зняти ролик про кота','crowd'],
  ['🚲','Велосипедна команда','Велосипедисти пропонують об’їхати місто. Що їм передати?', 'Зразки для перевірки','quality','Запрошення для друзів','crowd'],
  ['🎁','Коробка сюрпризів','Сусіди пропонують відкрити одну коробку. Що оберемо?', 'Набір інструментів','work','Смаколики для всіх','rest'],
  ['🌟','Ніч винахідників','На виставці є час для одного експерименту. Який спробуємо?', 'Зробити прототип','work','Провести показ','crowd'],
];
export function cityStory(S) {
  const s = S.s;
  if (s.over || !s.flags.simStarted || s.flags.classic) return null;
  const [symbol,title,body,a,x,b,y] = stories[s.week % stories.length];
  const options = [[a,x],[b,y]].map(([label,key]) => {
    if ((key === 'rest' && s.founder.energy >= 99.5) || (key === 'quality' && s.product.quality >= 99.5)) {
      key = [x,y].includes('crowd') ? 'work' : 'crowd';
      label = key === 'work' ? 'Допомогти майстрам' : 'Запросити друзів';
    }
    return { label, key, effect:S.storyEffect(key) };
  });
  return { symbol, title, body, options, picked:s.flags.story?.week === s.week ? s.flags.story : null };
}

function nextMove(S) {
  const s = S.s, letter = pendingLetters(S)[0], story = cityStory(S);
  if (s.over) return '';
  const shop = s.flags.format === 'physical';
  let title = 'Перевірмо, як ідуть справи', text = 'Оберіть бонус або одразу завершіть тиждень, щоб побачити результат.', action = 'endWeek', label = 'Завершити тиждень';
  if (letter) {
    title = 'Чекаємо на вашу відповідь';
    text = letter.title;
    action = 'replyNow'; label = 'Вибрати відповідь';
  } else if (s.flags.pilotStart == null && !s.product.launched) {
    title = shop ? 'Відкрийте свій магазин' : 'Запустіть перший продукт';
    text = 'Старт без витрат. Від ' + money(PILOT_PROFIT) + ' прибутку на тиждень. Тривалість — ' + Math.min(PILOT_WEEKS, S.weekLimit - s.week) + ' тиж.';
    action = 'startPilot'; label = 'Прийняти замовлення';
  } else if (s.company.form === 'none' && s.product.launched && (s.flags.pilotStart == null || s.flags.pilotStart < s.week)) {
    title = 'Час приймати оплату від клієнтів'; text = 'У грі реєстрація безкоштовна. Далі ФОП сплачує 5% доходу та 1 300 ₴ на місяць.';
    action = 'quickForm'; label = 'Відкрити ФОП · 0 ₴';
  } else if (s.flags.pilotStart != null && s.week < s.flags.pilotStart + PILOT_WEEKS) {
    title = 'Перше замовлення в роботі';
    text = 'Завершіть тиждень, щоб отримати оплату. Залишилося виплат — ' + Math.min(S.weekLimit - s.week, s.flags.pilotStart + PILOT_WEEKS - s.week) + '.';
  } else if (shop && ownStock(S) && phys(S).stock <= 0 && !phys(S).incoming) {
    title = 'Поповніть полиці'; text = 'Виберіть кількість товару на складі й замовте партію.';
    action = 'bp'; label = 'Відкрити склад';
  }
  const build = s.product.launched && Object.keys(S.I.features).some(id => !S.has(id) && !s.product.queue.includes(id));
  return `<div class="city-strip"><section class="city-move"><div><small>${icon('compass',16)} Наступний крок</small><h2>${esc(title)}</h2><p>${esc(text)}</p></div>
    <div class="move-actions"><button type="button" class="btn primary" data-act="${action}" ${action === 'bp' ? 'data-k="srv"' : ''}>${label} ${icon('right',16)}</button>
    ${build && !letter ? `<button type="button" class="btn" data-act="pickUpgrade">+ Покращити продукт</button>` : ''}</div></section>
    ${story ? `<button type="button" class="story-tile" data-act="openStory"><span aria-hidden="true">${story.symbol}</span><span><small>${story.picked ? '✓ Подарунок отримано' : 'Пригода тижня'}</small><b>${story.title}</b><span>${story.picked ? esc(story.picked.effect) : 'Вибрати подарунок →'}</span></span></button>` : ''}</div>`;
}

function guideDetails(S) {
  const s = S.s;
  if (s.over || pendingLetters(S).length) return '';
  const help = (s.flags.pilotStart == null && s.product.launched ? '<section class="card"><h2>Перший замовник</h2><p>Безкоштовний запуск з оплатою за демонстрацію до чотирьох тижнів.</p><button class="btn primary" data-act="startPilot">Прийняти замовлення</button></section>' : '') + firstSaleGuide(S);
  return help ? `<details class="city-help"><summary>Як налаштувати продажі самостійно</summary><div class="quest-tips">${help}</div></details>` : '';
}

function cityStats(S) {
  const s = S.s, history = s.history.slice(-8), last = history.at(-1);
  const diff = last ? last.rev - last.cost : 0;
  const rw = S.runwayWeeks(), fc = forecast(S, 4);
  function stat(symbol, title, value, sub, get) {
    const values = get ? history.map(get).filter(Number.isFinite) : [];
    const min = Math.min(...values), span = Math.max(...values) - min;
    const points = values.map((v,i) => [i * 80 / (values.length - 1 || 1), span ? 24 - (v-min)*20/span : 14].join(',')).join(' ');
    const line = values.length > 1 ? `<svg class="lv-trend" viewBox="-2 0 84 28" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>` : '';
    return `<div class="kpi"><span class="kpi-l">${icon(symbol,17)} ${title}</span><b>${value}</b><small>${sub}</small>${line}</div>`;
  }
  return `<section class="kpis" aria-label="Показники бізнесу">
    ${stat('wallet','Гроші',money(s.cash),last ? 'Після тижня ' + (last.week + 1) : 'Стартові кошти',w => w.cash)}
    ${stat('users',s.flags.format === 'physical' ? 'Покупці' : 'Клієнти',num(S.activeUsers()),'Платять ' + num(S.paidUsers()),w => w.users)}
    ${stat('coins','Виручка',money(last?.rev || 0),last ? 'За останній тиждень' : 'Очікуємо на продажі',w => w.rev)}
    ${stat('trend',diff < 0 ? 'До окупності' : 'Прибуток',money(Math.abs(diff)),last ? 'За останній тиждень' : 'Після першого тижня',w => w.rev-w.cost)}
    <div class="lv-outlook">${icon('clock',16)} <span>${rw === Infinity ? 'Кошти не зменшуються' : 'Грошей вистачить приблизно на ' + (rw > 104 ? '2+ роки' : Math.max(0,Math.floor(rw)) + ' тиж.')} · Прогноз на місяць — ${money(fc.cash)}</span></div>
  </section>`;
}

export function liveHome(S, ui) {
  const s = S.s, L = liveState(ui), last = s.history.at(-1), physical = s.flags.format === 'physical';
  return `<section class="lv" aria-label="Живий офіс компанії" data-format="${physical ? 'physical' : 'online'}">
    ${adventure(S)}
    <div id="lv-note" role="status" aria-live="polite"></div>
    ${last?.grant ? `<p class="lv-warn">🌈 Місто дало вам ще одну спробу та ${money(last.grant)}. Спробуйте зменшити витрати або влаштувати фестиваль.</p>` : ''}
    <div class="lv-grid">
      <div class="lv-col">
        <div class="lv-stage">
          <div class="city-clock">
            <div class="lv-hud" aria-live="off" title="Перемотування зупиниться саме, якщо прийде лист, що чекає на рішення, якщо грошей лишиться менше ніж на 8 тижнів або у вас закінчаться сили.">
              <span class="city-week">Тиждень ${Math.min(s.week+1,S.weekLimit)}</span>
              <span id="lv-day">${dayName(L.tick)}</span><span id="lv-clock">${clockText(L.tick)}</span>
              <i class="lv-wk" aria-hidden="true"><b id="lv-wkb"></b></i>
              <span class="lv-run" id="lv-run">Пауза</span>
            </div>
            ${physical ? `<button type="button" class="lv-bld" data-act="bToggle" aria-pressed="${!!(L.bOpen || L.tool)}">${icon('building',16)} Будівництво</button>` : ''}
          </div>
          ${physical && (L.bOpen || L.tool) ? buildBar(S,L) : ''}
          ${liveScene(S)}
          ${L.panel ? popCard(S,L) : ''}
        </div>
      </div>
      <aside class="lv-rail" aria-label="Дії цього тижня">
        ${nextMove(S)}
        ${weeklyBonuses(S)}
        ${guideDetails(S)}
      </aside>
    </div>
    ${cityStats(S)}
    <div class="lv-review">
      ${missionsCard(S)}
      <aside class="lv-side lv-news"><header><h2>${icon('mail',18)} Новини міста</h2>
        <button class="btn sm" data-act="go" data-to="inbox">До пошти ${icon('right',14)}</button></header>${feed(S)}</aside>
    </div>
    ${s.over ? '' : `<div class="quest-safety"><span>${s.flags.classic ? 'Класична гра. Коли кошти закінчаться, у вас буде два тижні на відновлення.' : '🛟 Другий шанс. Якщо кошти закінчаться, місто допоможе й ви зможете грати далі.'}</span><button class="btn sm" data-act="citySafety">${s.flags.classic ? 'Увімкнути допомогу' : 'Грати без допомоги'}</button></div>`}
  </section>`;
}

// оновлення живих частин без перемальовування сцени (щоб не збивати анімацію)
export function paintLive(root, S, L) {
  const scene = root.querySelector('.lv-scene'); if (!scene) return;
  scene.dataset.night = isNight(L.tick) ? '1' : '0';
  paintCity(root, S, L);
  const set = (id, t) => { const el = root.querySelector('#' + id); if (el) el.textContent = t; };
  set('lv-day', dayName(L.tick)); set('lv-clock', clockText(L.tick));
  set('lv-run', L.run === 'pause' ? 'Пауза' : L.kind === 'play' ? 'Іде час' : 'Перемотування');
  const hud = root.querySelector('.lv-hud'); if (hud) hud.dataset.running = String(L.run !== 'pause');
  const wk = root.querySelector('#lv-wkb'); if (wk) wk.style.width = ((L.tick + 1) / TICKS * 100) + '%';
  const note = root.querySelector('#lv-note');
  if (note) { const html = L.note ? `<p class="lv-notep">${icon('alert', 18)}<span>${esc(L.note)}</span>${L.noteGo ? `<button class="btn sm" data-act="go" data-to="${esc(L.noteGo)}">Відкрити</button>` : ''}</p>` : ''; if (note._h !== html) { note.innerHTML = html; note._h = html; } }
}
