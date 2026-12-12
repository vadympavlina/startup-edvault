// Симулятор стартапу · панель будівлі в «Місті компанії»: керування з картинки. Нових правил тут немає:
// кожна кнопка викликає ту саму дію, що й відповідний розділ (години, ціна, бюджети, черга функцій, листи).
import { esc } from './ui.js';
import { icon } from './icons.js';
import { money, num, pct, HOURS, plural } from './sim.js';
import { CHANNELS, roleName } from './data.js';
import { crisisOf } from './crises.js';
import { shopResults, MAX_SHOPS, extraRent, canExpand, LOC, OPEN, SUP, phys, rentNow, siteCost, UPKEEP, workCut, FIRST_STOCK, trafficNow, ownStock, orderSizes, unitCost, secondCost, mods, BUILD, MAX_LVL, REFUND, builds, buildInfo, buildCost, upCost, upkeepNow, trafficBoost } from './physical.js';

export const BP = {
  hq: { n: 'Штаб', c: '#5b6b8f', d: 'Ваш час, цільові клієнти й листи, що чекають рішення.', go: 'dash', goT: 'На головну' },
  app: { n: 'Застосунок', c: '#3d5afe', d: 'Продукт: ціна, модель заробітку, запуск і якість.', go: 'pricing', goT: 'До цін' },
  dev: { n: 'Розробка', c: '#6a5acd', d: 'Черга функцій: що будує команда зараз.', go: 'product', goT: 'До продукту' },
  srv: { n: 'Сервери', c: '#2f8f83', d: 'Інфраструктура: витримує чи ні велику кількість клієнтів.', go: 'product', goT: 'До продукту' },
  mkt: { n: 'Маркетинг', c: '#e8833a', d: 'Скільки грошей і сил ідуть на привернення клієнтів.', go: 'marketing', goT: 'До реклами' },
  rival: { n: 'Конкурент', c: '#8a3a3a', d: 'Хто ще бореться за ваших клієнтів і що з цим робити.', go: 'customers', goT: 'До клієнтів' },
  sup: { n: 'Підтримка', c: '#1f9d6a', d: 'Люди, що відповідають клієнтам і тримають їх задоволеними.', go: 'team', goT: 'До команди' },
};
// фізичний формат: інші назви, ті самі місця
const PHP = {
  hq: { n: 'Офіс', d: 'Ваш час, цільові покупці й листи, що чекають рішення.' },
  app: { n: 'Магазин', d: 'Оберіть місце, графік і ціну. Витрати на оренду повторюються щотижня.', go: 'pricing', goT: 'До цін', c: '#c0508f' },
  dev: { n: 'Виробництво', d: 'Що вдосконалює команда в товарі.', c: '#7a6a55' },
  srv: { n: 'Склад', d: 'Запас товару, постачальник і замовлення.', c: '#8a8f99', go: 'dash', goT: 'На головну' },
  mkt: { n: 'Реклама', d: 'Вивіски й реклама привертають покупців.' },
  sup: { n: 'Доставка', d: 'Скільки товару в дорозі й що з поставкою.', c: '#2f8f83' },
};
const HR = [['product', 'Продукт', 'code'], ['customers', 'Клієнти', 'users'], ['content', 'Соцмережі', 'heart'], ['sales', 'Продажі', 'phone'], ['invest', 'Інвестори', 'handshake'], ['freelance', 'Підробіток', 'laptop'], ['rest', 'Відпочинок', 'sun']];
// наймання прямо з панелі: ті самі дії, що в розділі «Команда» (співбесіда, пропозиція, підвищення, звільнення)
function people(S, roles, what) {
  const s = S.s, team = s.team.filter(m => !m.leaving && roles.includes(m.role)), cands = s.candidates.filter(c => roles.includes(c.role));
  const mem = m => `<div class="cb-p"><div><b>${esc(m.name)}</b><small>${esc(roleName(m.role, m.fem))}, рівень ${m.skill} з 5 · ${money(m.salary)}/міс</small><div class="cb-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(m.morale)}" aria-label="Настрій"><i style="width:${Math.round(m.morale)}%;${m.morale < 40 ? 'background:#d64545' : ''}"></i></div><small>настрій ${Math.round(m.morale)}%</small></div>${m.cofounder || m.intern ? '' : `<span class="cb-a"><button class="btn sm" data-act="raise" data-id="${esc(m.id)}">Зарплата +10%</button><button class="btn sm ghost danger" data-act="fire" data-id="${esc(m.id)}">Звільнити</button></span>`}</div>`;
  const cand = c => `<div class="cb-p"><div><b>${esc(c.name)}</b><small>${esc(roleName(c.role, c.fem))}, ${c.seen ? 'рівень ' + c.skill + ' з 5' : 'рівень ' + c.lo + '–' + c.hi + ' (уточніть на співбесіді)'}</small><small>Бажана зарплата — ${money(c.ask)}/міс</small></div><span class="cb-a">${c.seen ? '' : '<button class="btn sm" data-act="meet" data-id="' + esc(c.id) + '">Співбесіда</button>'}<button class="btn sm primary" data-act="offer" data-id="${esc(c.id)}">Обрати зарплату</button></span></div>`;
  return `${sec('Команда · ' + what,'Команда')}${team.length ? team.map(mem).join('') : info('Поки нікого немає: ви робите все самі.')}
  ${sec('Кандидати')}${cands.length ? cands.map(cand).join('') : info('Зараз немає кандидатів на ці ролі. Список оновлюється раз на чотири тижні.')}
  <p class="cb-n">Співбесіда відкриває точний рівень. Залишилось співбесід: ${3 - (s.flags.meets || 0)}. Замість частини зарплати можна запропонувати частку компанії.</p>`;
}
const tile = (l, v, cls = '') => `<div class="cb-t"><small>${esc(l)}</small><b class="${cls}">${v}</b></div>`;
const sec = (t, jump) => `<h3 class="cb-s"${jump ? ' data-section="' + jump + '" tabindex="-1"' : ''}>${esc(t)}</h3>`;
const info = t => `<p class="cb-i">${icon('info', 15)}<span>${t}</span></p>`;
const out = (id, t) => `<output data-out="${id}">${t}</output>`;

// Дія, пояснення й вартість залишаються на одній кнопці.
function option(act, title, effect, { key, id, value, note, selected, disabled, to } = {}) {
  const attrs = Object.entries({ k:key, id, v:value, to }).filter(([,v]) => v != null)
    .map(([k,v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<button type="button" class="cb-choice" data-act="${act}" ${attrs}
    ${selected == null ? '' : `aria-pressed="${selected}"`} ${disabled ? 'disabled' : ''}>
    <b>${esc(title)}</b><small>${esc(effect)}</small>${note ? `<em>${esc(note)}</em>` : ''}
    ${selected ? '<strong>✓ Обрано</strong>' : ''}</button>`;
}
const choices = (...cards) => `<div class="cb-options">${cards.join('')}</div>`;
const linkCard = (key, title, effect) => option('bp',title,effect,{key,note:'Відкрити →'});
const weekPlans = {
  make: { title:'Створювати', text:'Більше часу на нові функції й товар.', hours:[25,5,5,5,0,0,10] },
  reach: { title:'Залучати людей', text:'Більше дописів і часу на продажі.', hours:[10,5,15,10,0,0,10] },
  rest: { title:'Відновити сили', text:'Більше відпочинку, менше розробки.', hours:[10,5,5,5,0,0,25] },
};
export function applyWeekPlan(S, key) {
  const plan = weekPlans[key];
  if (!plan || S.s.over) return;
  HR.forEach(([k],i) => S.setHours(k,plan.hours[i]));
  S.s.flags.cityHours = S.s.week;
}
function priceCards(S) {
  const k = S.s.target, v = S.s.price[k];
  if (S.modelOf(k) === 'free') return info('Зараз продукт безкоштовний. Для продажів виберіть платну модель.');
  const price = (title, amount, effect) => option('cityPrice', title, effect, {
    value:amount, key:k, note:money(v) + ' → ' + money(amount), disabled:amount === v,
  });
  return choices(
    price('Знизити ціну', Math.max(0,Math.round(v*.9)), 'Легше залучити покупців, але кожен платить менше.'),
    price('Підняти ціну', Math.max(v+1,Math.round(v*1.1)), 'Більше грошей за продаж, але покупців може стати менше.')
  );
}
function launchCard(S) {
  if (S.s.product.launched) return '';
  const cards = [];
  if (S.s.flags.pilotStart == null) cards.push(option('startPilot','Прийняти замовлення','Замовник оплачує показ продукту до 4 тижнів. Для інших оплат перевірте реєстрацію компанії.',{note:'Безкоштовний старт'}));
  cards.push(S.canLaunch() ? option('launch','Запустити самостійно','Люди зможуть спробувати готову версію.',{note:'Запустити зараз'}) :
    linkCard('dev','Створити власну версію','Спершу додайте одне завдання в чергу.'));
  return sec('Як почнемо?','Запуск') + choices(...cards);
}
function featureCard(S,id) {
  const f = S.feature(id), cost = Math.ceil(f.cost - (S.s.product.progress[id] || 0));
  return option('queue',f.t,f.t === 'Аналітика продукту' ? 'Показує, скільки людей спробували продукт і скільки повернулися.' : f.desc || 'Команда виконає завдання з черги.',{ id, note:'У роботу · ' + cost + ' ' + plural(cost,'очко','очки','очок') });
}
const purposes = {
  hq: 'Оберіть план на тиждень або змініть години вручну.',
  app: 'Ціна впливає на кількість покупців і дохід від кожного продажу.',
  dev: 'Виберіть завдання. Команда працює над чергою згори вниз.',
  mkt: 'Залучайте людей безкоштовно або виділіть гроші на рекламу.',
  srv: 'Перевірте, чи вистачить потужності для всіх клієнтів.',
  sup: 'Швидкі відповіді допомагають утримати клієнтів.',
  rival: 'Виберіть, чим зацікавити покупців.',
};
const hourTips = ['Створення й виправлення','Розмови та опитування','Дописів стане більше','Робота з організаціями','Зустрічі з інвесторами','Додатковий заробіток','Повертає енергію'];

function hq(S) {
  const s = S.s, used = S.totalHours() + (s.mkt.events || 0), over = used > HOURS, pend = s.inbox.filter(m => m.choices && m.chosen == null);
  const letters = pend.map(m => { const cr = crisisOf(m); return `<div class="cb-l ${cr.tone === 'bad' ? 'cb-bad' : cr.tone === 'good' ? 'cb-good' : ''}"><span class="cb-tag">${cr.tone === 'bad' ? 'Криза' : cr.tone === 'good' ? 'Нагода' : 'Лист'}: ${esc(cr.t)}</span><b>${icon('mail', 15)} ${esc(m.title)}</b><p>${esc(String(m.body || ''))}</p>${m.choices.map((c, i) => `<button class="btn sm ${i === 0 ? 'primary' : ''}" data-act="choose" data-id="${esc(m.id)}" data-i="${i}">${esc(c)}</button>`).join('')}${m.until != null ? `<small>Вирішіть до кінця тижня ${m.until + 1}.</small>` : ''}</div>`; }).join('');
  const rows = HR.map(([k, t, ic], index) => { const v = s.hours[k] || 0; return `<div class="cb-h"><span>${icon(ic, 15)} <span>${t}<small>${hourTips[index]}</small></span></span><span class="hr-pm"><button class="ib" data-act="hrs" data-k="${k}" data-d="-1" aria-label="${t}: менше" ${v <= 0 ? 'disabled' : ''}>${icon('minus', 16)}</button><output>${v} год</output><button class="ib" data-act="hrs" data-k="${k}" data-d="1" aria-label="${t}: більше" ${v >= 40 ? 'disabled' : ''}>${icon('plus', 16)}</button></span></div>`; }).join('');
  const segs = S.segIds.map(k => `<button class="cb-sg ${s.target === k ? 'on' : ''}" data-act="target" data-k="${k}" aria-pressed="${s.target === k}"><b>${esc(S.seg(k).short)}</b><small>${S.seg(k).b2b ? 'організації' : 'люди'}</small></button>`).join('');
  return `<div class="cb-ts">${tile('Години', `${used} з ${HOURS}`, over ? 'bad' : '')}${tile('Сили', Math.round(s.founder.energy) + '%', s.founder.energy < 35 ? 'bad' : 'good')}${tile('Листи', pend.length, pend.length ? 'bad' : '')}</div>
  ${letters ? sec('Листи, що чекають рішення','Листи') + letters : ''}
  ${over ? info('План і заходи разом перевищують 50 годин. Зменште навантаження, щоб зберегти сили.') : ''}
  ${sec('План на цей тиждень','План')}${choices(...Object.entries(weekPlans).map(([key,plan]) => option('cityPlan',plan.title,plan.text,{
    key, selected:s.flags.cityHours === s.week && HR.every(([k],i) => s.hours[k] === plan.hours[i]),
    note:plan.hours[0] + ' год на продукт · ' + plan.hours[6] + ' на відпочинок'
  })))}
  ${sec('Змінити години вручну','Години')}${rows}<button class="btn sm" data-act="autoHours">${icon('bolt', 14)} Підібрати за мене</button>
  ${S.segIds.length > 1 ? sec('Для кого працюємо','Клієнти') + info('На цю групу спрямуємо рекламу й зусилля команди.') + `<div class="cb-sgs">${segs}</div>` : ''}`;
}
function app(S) {
  const s = S.s, p = s.product, ms = S.I.models.filter(m => m !== 'b2b'), k = s.target, G = S.seg(k), max = Math.max(200, Math.round(s.price[k] * 3 / 10) * 10);
  const free = s.model === 'free' && !G.b2b;
  return `<div class="cb-ts">${tile('Якість', Math.round(p.quality) + '%')}${tile('Функцій', p.built.length, 'good')}${tile('Оцінка клієнтів', S.nps(k), S.nps(k) < 0 ? 'bad' : '')}</div>
  ${launchCard(S)}
  ${sec('Ціна для «' + G.short + '»','Ціна')}${priceCards(S)}<div class="cb-sl"><input type="range" min="0" max="${max}" step="1" value="${s.price[k]}" data-in="price" data-k="${k}" ${free ? 'disabled' : ''} aria-label="Ціна для ${esc(G.short)}">${out('p-' + k, money(s.price[k]) + (S.I.kind === 'hardware' ? '/шт' : '/міс'))}</div>
  <p class="cb-i">${icon('info', 15)}<span>Привабливість ціни: ${out('pf-' + k, pct(S.priceF(k)))}. Дорожче дає більше з клієнта, але менше клієнтів.</span></p>
  ${ms.length > 1 && !G.b2b ? sec('Як заробляєте','Оплата') + `<div class="cb-sgs">${ms.map(m => `<button class="cb-sg ${s.model === m ? 'on' : ''}" data-act="model" data-k="${m}" aria-pressed="${s.model === m}"><b>${esc(S.model(m).t)}</b><small>${esc(S.model(m).desc)}</small></button>`).join('')}</div>` : ''}`;
}
function dev(S) {
  const phy = S.s.flags.format === 'physical', p = S.s.product, team = S.s.team.filter(m => !m.leaving && (m.role === 'dev' || m.role === 'design'));
  const row = id => {
    const f = S.feature(id); if (!f) return '';
    const pr = Math.round(Math.min(1, (p.progress[id] || 0) / Math.max(1, f.cost)) * 100);
    return `<div class="cb-f"><div><b>${esc(f.t)}</b><div class="cb-bar"><i style="width:${pr}%"></i></div><small>Готово на ${pr}%</small></div>
      <span class="cb-a"><button class="ib" data-act="qUp" data-id="${esc(id)}" aria-label="Вище">${icon('up',15)}</button><button class="ib" data-act="qDown" data-id="${esc(id)}" aria-label="Нижче">${icon('down',15)}</button>
      ${id === '_custom' ? '' : `<button class="ib" data-act="unqueue" data-id="${esc(id)}" aria-label="Прибрати">${icon('x',15)}</button>`}</span></div>`;
  };
  const backlog = Object.keys(S.I.features).filter(id => !S.has(id) && !p.queue.includes(id)).sort((a,b) => S.feature(a).cost - S.feature(b).cost);
  const best = upgradeAdvice(S,backlog);
  if (best && backlog.indexOf(best.id) >= 4) backlog.unshift(...backlog.splice(backlog.indexOf(best.id),1));
  return `<div class="cb-ts">${tile('Людей', team.length + 1)}${tile('У черзі', p.queue.length)}${tile('Помилок', Math.round(p.bugs), p.bugs > 40 ? 'bad' : '')}</div>
  ${sec('Зараз у роботі','Черга')}${p.queue.length ? p.queue.map(row).join('') : info(phy ? 'Черга порожня. Додайте покращення товару нижче.' : 'Черга порожня. Додайте функцію нижче.')}
  ${backlog.length ? sec('Можна додати','Завдання') + choices(...backlog.slice(0,4).map(id => featureCard(S,id))) : ''}
  ${backlog.length > 4 ? '<button class="btn sm" data-act="pickUpgrade">Усі варіанти покращень →</button>' : ''}
  ${people(S, ['dev', 'design'], phy ? 'виробництво й дизайн' : 'розробка й дизайн')}`;
}
function mkt(S) {
  const m = S.s.mkt, total = (m.ads || 0) + (m.bloggers || 0) * (CHANNELS.bloggers.post || 0);
  const sl = (k, t, min, max, step, v, fmt, ic) => `<div class="cb-sl2"><label>${icon(ic, 15)} ${esc(t)}${out('b-' + k, fmt(v))}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-in="budget" data-k="${k}" aria-label="${esc(t)}"></div>`;
  return `<div class="cb-ts">${tile('Реклама', money(m.ads || 0))}${tile('Блогерів', m.bloggers || 0)}${tile('Клієнт коштує', Number.isFinite(S.cac()) && S.cac() ? money(S.cac()) : '—')}</div>
  ${sec('Як запросити людей?','Ідеї')}${choices(
    option('pickBoost','Фестиваль','+350 до потоку цього тижня. Замінить інший бонус тижня.',{key:'crowd',note:'Безкоштовно',selected:S.s.flags.boost?.week === S.s.week && S.s.flags.boost.key === 'crowd'}),
    option('cityAds','Спробувати рекламу','Показати пропозицію новим людям. Бюджет повторюється щотижня.',{value:2000,note:'2 000 ₴ на тиждень',selected:m.ads === 2000}),
    option('cityAds','Вимкнути оголошення','Блогери, заходи й винагороди друзям налаштовуються окремо.',{value:0,note:'0 ₴ на оголошення',selected:!m.ads})
  )}
  ${sec('Налаштувати точніше','Бюджет')}${sl('ads', CHANNELS.ads.t, 0, 100000, 2000, m.ads || 0, v => money(v) + '/тиж', 'target')}${sl('events', CHANNELS.events.t, 0, 20, 2, m.events || 0, v => v + ' год/тиж', 'users')}${sl('referral', CHANNELS.referral.t, 0, Math.max(100, Math.round(S.s.price[S.s.target] * 1.5 / 10) * 10), 10, m.referral || 0, v => (v ? money(v) : 'вимкнено'), 'gift')}
  <div class="cb-h"><span>${icon('mic', 15)} Блогери, допис ${money(CHANNELS.bloggers.post)}</span><span class="hr-pm"><button class="ib" data-act="blog" data-d="-1" aria-label="Менше">${icon('minus', 16)}</button><output>${m.bloggers || 0}</output><button class="ib" data-act="blog" data-d="1" aria-label="Більше">${icon('plus', 16)}</button></span></div>
  ${info('Рекламу варто підкріпити продуктом: без запуску гроші йдуть даремно. Оголошення й блогери за тиждень: ' + money(total) + '.')}
  ${people(S, ['mkt', 'sales'], 'маркетинг і продажі')}`;
}
const dealMoney = n => Math.round(n).toLocaleString('uk-UA')+' ₴';
function rival(S, branch) {
  const s = S.s, k = s.target, list = S.rivals(), c = list.find(x=>x.id===branch) || list[0];
  const count = list.filter(x=>x.owned).length, left = s.cash-c.cost;
  const pressure = Math.max(0,S.compOf(k));
  const tabs = list.map(x=>`<button type="button" class="btn sm ${x.id===c.id?'primary':'ghost'}" style="flex:1;padding-inline:6px"
    data-act="bp" data-k="rival" data-branch="${x.id}" aria-pressed="${x.id===c.id}">${x.owned?'✓ ':''}${x.name}</button>`).join('');
  const why = c.weight ? 'Конкуренція за групу «'+S.seg(k).short+'» знизиться з '+pct(pressure)+' до '+pct(Math.max(0,pressure-c.weight))+'.' :
    'Ця команда працює з іншими покупцями. Після викупу про вас дізнається більше людей.';
  return `<div class="row gap wrap" role="group" aria-label="Компанії міста">${tabs}</div>
    <div class="cb-l" data-company="${c.id}">
      <b>${icon('building',17)} ${esc(c.product)}</b>
      ${c.owned ? `<p>✓ У вашій команді з тижня ${c.week+1}. Будівля позначена зеленим прапорцем.</p>` :
        `<p>${esc(why)}</p>`}
      <p>Кожна придбана компанія додає 6% до базового потоку людей. Продажі залежать від вашої пропозиції.</p>
      ${c.owned ? '' : option('buyRival','Викупити за '+dealMoney(c.cost),
        left<0?'Ще потрібно '+dealMoney(-left):'Після угоди залишиться '+dealMoney(left)+'.',
        {id:c.id,disabled:left<0 || !!s.over,note:left<0?'Накопичте кошти':left<S.fixedCosts()*2?'Обережно, залишиться мало коштів':'Разова оплата · без оренди'})}
    </div>
    <div class="cb-ts">${tile('У команді',count+' з '+list.length)}${tile('До потоку','+'+pct(S.dealBonus()),'good')}${tile('На рахунку',money(s.cash))}</div>
    ${info(count===list.length?'Усі компанії міста вже з вами! Тепер зосередьтеся на якості й продажах.':'Натисніть назву компанії, щоб порівняти умови. Викуп можна відкласти.')}
    ${sec('Як іще залучити клієнтів')}${choices(
      option('bpCut','Знизити ціну на 10%','Покупцям доступніше, але за кожен продаж отримаєте менше.',{note:money(s.price[k]) + ' → ' + money(Math.round(s.price[k]*.9)), disabled:!s.price[k] || S.modelOf(k) === 'free'}),
      linkCard('dev','Покращити продукт','Додайте щось корисне без зниження ціни.'),
      linkCard('mkt','Розповісти про себе','Запросіть більше людей на безкоштовний фестиваль.')
    )}`;
}
function sup(S) {
  const team = S.s.team.filter(m => !m.leaving && m.role === 'support'), u = S.activeUsers();
  return `<div class="cb-ts">${tile('Людей', team.length)}${tile('Клієнтів', num(u))}${tile('Вплив', '+' + Math.round(S.supportBoost() * 100) + '%', 'good')}</div>
  ${choices(linkCard('hq','Почути клієнтів','Виділіть години на спілкування й опитування.'),linkCard('dev','Виправити недоліки','Перевірте чергу й додайте корисну функцію.'))}
  ${people(S, ['support'], 'підтримка')}`;
}
function srv(S) {
  const infra = S.hasFlag('infra'), u = S.activeUsers(), lim = infra ? 90000 : 9000, load = Math.min(100, Math.round(u / lim * 100));
  return `<div class="cb-ts">${tile('Клієнтів', num(u))}${tile('Хмара', infra ? 'масштаб' : 'базова', infra ? 'good' : '')}${tile('Навантаж.', load + '%', load > 70 ? 'bad' : '')}</div>
  <div class="cb-bar big"><i style="width:${load}%;${load > 70 ? 'background:#d64545' : ''}"></i></div>
  ${infra ? info('Сервери вже посилено. Тепер обслуговувати кожного клієнта дешевше.') : info('Що більше навантаження, то вищий ризик збоїв.')}
  ${choices(...Object.keys(S.I.features).filter(id => !infra && S.feature(id).infra && !S.s.product.queue.includes(id)).map(id => featureCard(S,id)),linkCard('dev','Відкрити чергу','Перевірте, над чим зараз працює команда.'))}`;
}

const trafficText = value => value === 1 ? 'звичайний потік' : 'на ' + Math.round((value-1)*100) + '% більше людей';
const card = (act, key, selected, title, effect, note) => option(act,title,effect,{key,selected,note});
function networkCard(S) {
  const count = phys(S).points, cost = secondCost(S), missing = cost - S.s.cash;
  if (count >= MAX_SHOPS) return info('Усі магазини міста відкрито! Стеж за запасами, щоб товару вистачало для всієї мережі.');
  const growth = Math.round(60 / (1 + .6 * (count - 1)));
  return `<div class="cb-l"><b>${icon('building', 15)} Магазин №${count+1} · до ${MAX_SHOPS} у місті</b>
    <p>На карті з’явиться нова точка. Потік людей +${growth}%, витрати +${money(extraRent(S))}/тиж. Усі магазини мають спільний склад, ціни й графік.</p>
    <button class="btn sm primary" data-act="phSecond" ${missing > 0 ? 'disabled' : ''}>${icon('plus',14)} Відкрити за ${money(cost)}</button>
    ${missing > 0 ? '<p>Залишилося зібрати '+money(missing)+'.</p>' : ''}</div>`;
}
function shopReport(S, branch) {
  const p = phys(S), week = S.s.history.at(-1), result = shopResults(week)[branch-1];
  const opened = branch === 1 ? 0 : p.openWeeks?.[branch];
  const since = Number.isInteger(opened) ? ' · працює з тижня '+(opened+1) : '';
  const tabs = p.points > 1 ? `<div class="row gap wrap" role="group" aria-label="Вибрати магазин">
    ${Array.from({length:p.points},(_,i) => `<button type="button" class="btn sm ${branch===i+1?'primary':'ghost'}" style="padding-inline:4px;min-width:34px;flex:1" data-act="bp" data-k="app" data-branch="${i+1}" aria-label="Магазин №${i+1}" aria-pressed="${branch===i+1}">№${i+1}</button>`).join('')}</div>` : '';
  if (!result) return tabs + info('Магазин №'+branch+since+'. Завершіть тиждень, щоб побачити клієнтів, продажі й прибуток цієї точки.');
  const r = result, exact = n => n.toLocaleString('uk-UA')+' ₴';
  return `${tabs}${sec('Тиждень '+(week.week+1)+since,'Результат')}
    <div class="cb-ts" data-report="${branch}">
      ${tile('Клієнти',r.clients.toLocaleString("uk-UA"))}${tile('Продано',r.sales.toLocaleString("uk-UA")+' шт.')}
      ${tile(r.profit<0?'Збиток':'Прибуток',exact(Math.abs(r.profit)),r.profit<0?'bad':'good')}
    </div>
    <div class="cb-l">
      <p>Виручка <b>${exact(r.revenue)}</b> − витрати <b>${exact(r.cost)}</b> = <b>${exact(r.profit)}</b></p>
      ${r.demo ? '<p>У виручці є '+exact(r.demo)+' за показ продукту.</p>' : ''}
      ${r.missed ? '<p>Без покупки або з поверненням — '+num(r.missed)+'.</p>' : ''}
      <details><summary>Як це пораховано?</summary>
        <p>Клієнти — усі, хто хотів купити товар, включно з повторними зверненнями. Продажі рахуємо у штуках без повернень.</p>
        <p>Це оцінка за попитом біля кожної точки. Виручку ділимо за кількістю проданих товарів, а коли продажів немає — за попитом. Оплату за показ і спільні витрати ділимо порівну.</p>
      </details>
    </div>`;
}
function shopP(S, branch) {
  const p = phys(S), s = S.s, k = s.target, G = S.seg(k), max = Math.max(200, Math.round(s.price[k] * 3 / 10) * 10);
  return `${shopReport(S,branch)}
  ${sec('Уся мережа','Мережа')}<div class="cb-ts">${tile('Потік', '×' + (Math.round(trafficNow(S) * 100) / 100), trafficNow(S) >= 1 ? 'good' : 'bad')}${tile('За тиждень', money(rentNow(S)))}${tile('Точок', p.points)}</div>
  ${launchCard(S)}
  ${networkCard(S)}
  ${mods(S).length ? mods(S).map(m => info('Зараз діє: ' + esc(m.t) + ', потік ×' + m.traffic + ' до кінця тижня ' + (m.until + 1) + '.')).join('') : ''}
  ${sec('Де магазин','Місце')}<div class="cb-pcs">${Object.entries(LOC).map(([id, l]) => card('phLoc', id, p.loc === id, l.t, l.d, `${money(siteCost(S,l,p.points))}/тиж. · ${trafficText(l.traffic)}`)).join('')}</div>
  ${sec('Години роботи','Години')}<div class="cb-pcs">${Object.entries(OPEN).map(([id, o]) => card('phOpen', id, p.open === id, o.t, o.d, `${o.min ? money(siteCost(S,o,p.points)) + '/тиж.' : 'Без доплат'} · ${trafficText(o.traffic)}`)).join('')}</div>
  ${sec('Ціна для «' + G.short + '»','Ціна')}${priceCards(S)}<div class="cb-sl"><input type="range" min="0" max="${max}" step="1" value="${s.price[k]}" data-in="price" data-k="${k}" aria-label="Ціна для ${esc(G.short)}">${out('p-' + k, money(s.price[k]) + (S.I.kind === 'hardware' ? '/шт' : '/міс'))}</div>
  `;
}
function storeP(S) {
  const p = phys(S), own = ownStock(S), eng = S.s.stock?.units || 0, st = own ? p.stock : eng, lim = 120, pct2 = Math.min(100, Math.round(st / lim * 100)), last = p.last;
  if (!own) return `<div class="cb-ts">${tile('Запас', st + ' шт.', st < 15 ? 'bad' : 'good')}${tile('Постачальник', 'у розділі')}${tile('Точок', p.points)}</div>${choices(option('go','Замовити виробництво','Оберіть розмір партії та перевірте вартість перед оплатою.',{to:'finance',note:'До фінансів →'}))}`;
  return `<div class="cb-ts">${tile('Запас', st + ' шт.', st < 15 ? 'bad' : 'good')}${tile('У дорозі', p.incoming + ' шт.')}${tile('Втрачено', (last?.lost || 0) + ' шт.', last?.lost ? 'bad' : '')}</div>
  <div class="cb-bar big" role="meter" aria-valuemin="0" aria-valuemax="${Math.max(lim,st)}" aria-valuenow="${st}" aria-label="Запас товару"><i style="width:${pct2}%;${st < 15 ? 'background:#d64545' : ''}"></i></div>
  ${st < 15 ? `<p class="cb-i cb-warn">${icon('alert', 15)}<span>Товар закінчується: покупці йтимуть без покупки. Замовте партію.</span></p>` : ''}
  ${sec('Замовити партію','Партія')}${info('Виберіть партію, щоб купити товар. Гроші спишуться одразу.')}<div class="cb-ord">${orderSizes(S).map((n,i) => `<button class="btn sm" data-act="phOrder" data-n="${n}" ${S.s.cash >= n * unitCost(S, p.sup) ? '' : 'disabled'}><b>${['Мала','Середня','Велика'][i]}</b><span>${n} шт.</span><small>${money(n * unitCost(S, p.sup))}</small></button>`).join('')}</div>
  ${p.incoming ? info('Замовлення в дорозі приїде наступного тижня' + (SUP[p.sup].late > .1 ? ', але цей постачальник інколи затримує.' : '.')) : info('Замовляйте заздалегідь: товар приїжджає лише наступного тижня.')}
  ${sec('Постачальник','Постачальник')}<div class="cb-pcs">${Object.entries(SUP).map(([id, o]) => card('phSup', id, p.sup === id, o.t, o.d, `${money(unitCost(S, id))} за штуку`)).join('')}</div>`;
}
function deliveryP(S) {
  const p = phys(S), team = S.s.team.filter(m => !m.leaving && m.role === 'support');
  const own = ownStock(S), incoming = own ? p.incoming : S.s.stock.orders.reduce((sum,o) => sum + o.n,0), stock = own ? p.stock : S.s.stock.units;
  return `<div class="cb-ts">${tile('У дорозі', incoming + ' шт.')}${tile('Кур’єрів', team.length)}${tile('Запас', stock + ' шт.', stock < 15 ? 'bad' : 'good')}</div>
  ${choices(linkCard('srv',incoming ? 'Перевірити запас' : 'Поповнити склад','Подивіться, скільки товару є, і виберіть партію.'), linkCard('app','Перейти в магазин','Довший робочий день може залучити більше покупців.'))}
  ${people(S, ['support'], 'доставка й підтримка')}`;
}
const BODY = { hq, app, dev, srv, mkt, sup, rival };
const BODY_P = { ...BODY, app: shopP, srv: storeP, sup: deliveryP };

function builtPanel(S, id) { // споруда, яку збудував гравець
  const x = builds(S).items.find(y => y.id === id); if (!x) return '';
  const T = BUILD[x.t], up = x.lvl < MAX_LVL ? upCost(S, x) : 0, back = Math.round((x.paid || buildCost(S, x.t)) * REFUND), keep = Math.round(buildCost(S, x.t) * UPKEEP * x.lvl);
  return `<aside class="lv-side cb" aria-label="${esc(T.t)}" style="--bc:#e8b86b"><header class="cb-h0"><h2>${esc(T.t)}</h2><p>${esc(T.d)}</p><button class="ib cb-x" data-act="bpClose" aria-label="Закрити панель">${icon('x', 18)}</button></header>
    <div class="cb-b"><div class="cb-ts">${tile('Рівень', x.lvl + ' з ' + MAX_LVL)}${tile('Утримання', money(keep) + '/тиж.')}${tile('Потік міста', '×' + (Math.round(trafficBoost(S) * 100) / 100), trafficBoost(S) > 1 ? 'good' : '')}</div>
    ${info(buildInfo(S, x) + '.')}
    ${x.lvl < MAX_LVL ? choices(option('bUp','Підняти до рівня ' + (x.lvl+1),(x.t === 'store' ? 'Захист від затримок уже діє. Додаткової переваги немає' : buildInfo(S,{...x,lvl:x.lvl+1})) + '. Утримання — ' + money(Math.round(buildCost(S,x.t)*UPKEEP*(x.lvl+1))) + '/тиж.',{id:x.id,note:money(up) + (S.s.cash < up ? ' · бракує коштів' : ' зараз'),disabled:S.s.cash < up})) : info(x.t === 'store' ? 'Склад уже захищає від затримок.' : 'Це найвищий рівень.')}
    ${choices(option('bDel','Знести будівлю','Ви втратите її переваги. Ділянка стане вільною.',{id:x.id,note:'Повернеться ' + money(back)}))}
    <p class="cb-i">${icon('info', 15)}<span>Усі споруди разом: утримання ${money(upkeepNow(S))} на тиждень.</span></p></div></aside>`;
}
export function buildingPanel(S, key, branch = 1) {
  if (String(key).startsWith('b:')) return builtPanel(S, +String(key).slice(2));
  const phy = S.s.flags.format === 'physical', b = BP[key] && { ...BP[key], ...(phy ? PHP[key] : {}) }; if (!b) return '';
  const shop = phy && key === 'app';
  if (shop) {
    if (!Number.isInteger(branch) || branch < 1 || branch > phys(S).points) branch = 1;
    b.n += ' №'+branch;
    b.d = 'Результати цієї точки та налаштування всієї мережі.';
  }
  if (key === 'rival') {
    const c = S.rivals().find(x=>x.id===branch) || S.rivals()[0];
    b.n = (c.owned ? 'Ваша компанія' : 'Конкурент')+' «'+c.name+'»';
    if (c.owned) b.c = '#159777';
  }
  const body = key === 'rival' ? rival(S,branch) : shop ? shopP(S,branch) : (phy ? BODY_P : BODY)[key](S);
  const hint = phy && PHP[key] && ['app','srv','sup'].includes(key) ? b.d : purposes[key];
  return `<aside class="lv-side cb" aria-label="${esc(b.n)}" style="--bc:${b.c}">
    <header class="cb-h0"><h2>${esc(b.n)}</h2><p>${esc(hint)}</p><button class="ib cb-x" data-act="bpClose" aria-label="Закрити панель">${icon('x', 18)}</button></header>
    <div class="cb-b">${body}</div>
    <button class="btn sm" data-act="${b.go === 'dash' ? 'bpClose' : 'go'}" data-to="${b.go}">${esc(b.goT)}</button></aside>`;
}

// Одна порада для поточного стану. Не змінює план, ціну чи гроші сама.
export function upgradeAdvice(S, ids) {
  if (!ids.length) return null;
  const p = S.s.product, find = flag => ids.find(id => S.feature(id)[flag]);
  const core = find('core'), pay = find('pay'), infra = find('infra');
  const required = ids.find(id => S.missingReq().includes(id));
  if (!p.launched && !p.built.length && core) return { id:core, why:'Почніть з основної функції, щоб запустити продукт.' };
  if (pay && !S.hasFlag('pay') && S.modelOf(S.s.target) !== 'free') return { id:pay, why:'Без цієї функції клієнти не зможуть платити.' };
  if (required) return { id:required, why:'Цього бракує групі клієнтів, яку ви обрали.' };
  if (infra && S.activeUsers() > 6300 && !S.hasFlag('infra')) return { id:infra, why:'Серверам уже важко. Більша потужність зменшить ризик збоїв.' };
  const left = id => S.feature(id).cost - (p.progress[id] || 0);
  const id = ids.reduce((a,b) => left(a) <= left(b) ? a : b);
  return { id, why:'Це одне з найшвидших покращень серед доступних.' };
}

export function buildingAdvice(S, key, branch = 1) {
  const s = S.s, p = s.product, shop = s.flags.format === 'physical';
  const last = s.history.at(-1), loss = last && last.cost > last.rev;
  const low = s.cash < 4000 || S.runwayWeeks() < 8 || loss;
  const inventory = shop && ownStock(S);
  const stock = inventory ? s.phys?.stock ?? FIRST_STOCK : s.stock.units;
  const incoming = inventory ? s.phys?.incoming || 0 : s.stock.orders.reduce((n,o) => n + o.n,0);
  const need = inventory ? Math.max(15, s.phys?.last?.sold || 0) : S.seg().units || 1;
  const scarce = (inventory || S.I.kind === 'hardware') && stock < need;
  const pick = (act, why, attrs = {}, title) => ({ act, why, attrs, title });
  const keep = (why,title = 'Залишити як є') => pick('bpClose',why,{},title);
  const visit = (k,title,why) => pick('bp',why,{ k },title);
  const tired = s.founder.energy < 40;
  if (s.over) return keep('Гру завершено. Результати вже можна переглянути.');
  if (key.startsWith('b:')) {
    const x = builds(S).items.find(item => item.id === Number(key.slice(2)));
    if (!x || x.lvl >= MAX_LVL) return keep('Будівля вже на найвищому рівні. Збережіть її переваги.');
    if (x.t === 'store') return keep('Склад уже захищає від затримок. Далі платити за це не потрібно.');
    if (low || s.cash < upCost(S,x) * 2) return keep('Збережіть запас грошей. Вищий рівень збільшить щотижневі витрати.');
    if (x.t === 'work' && workCut(S) >= .3) return keep('Цехи вже знижують вартість товару на максимальні 30%.');
    if (x.t !== 'work' && trafficBoost(S) >= 1.35) return keep('Споруди вже дають найбільший можливий приріст відвідувачів.');
    return pick('bUp',x.t === 'work' ? 'Вищий рівень здешевить закупівлю товару.' : 'Є запас грошей, а ця будівля може привести ще більше людей.');
  }
  if (key === 'hq') {
    if (s.inbox.some(m => m.choices && m.chosen == null && m.until === s.week))
      return pick('replyNow','Час зупинився. Прочитайте лист і самі оберіть відповідь.',{},'Прочитати лист');
    if (s.mkt.events > 0 && S.totalHours() + s.mkt.events > HOURS) return visit('mkt','Перевірити заходи','Через заходи тиждень перевантажений. Зменште години заходів, щоб зберегти сили.');
    if (tired) return pick('cityPlan','Залишилось ' + Math.round(s.founder.energy) + '% енергії. Довший відпочинок поверне сили.',{k:'rest'});
    if (!p.launched || p.queue.length) return pick('cityPlan',p.queue.length ? 'У черзі є завдання. Більше годин на продукт допоможе виконати їх швидше.' : 'Спочатку підготуйте продукт, щоб було що продавати.',{k:'make'});
    return pick('cityPlan','Продукт працює. Додатковий час на дописи й продажі допоможе знайти клієнтів.',{k:'reach'});
  }
  if (key === 'app') {
    if (!p.launched) return s.flags.pilotStart == null ? pick('startPilot','Перший замовник допоможе запустити продукт без витрат.') :
      S.canLaunch() ? pick('launch','Перша версія готова до показу.') : visit('dev','Підготувати продукт','Для запуску потрібна перша функція.');
    if (shop && scarce && !incoming) return visit('srv','Перевірити склад','Запас малий. Спершу перевірте, чи вистачить товару.');
    if (shop && canExpand(S)) return pick('phSecond','За чотири тижні є прибуток. Після відкриття залишаться гроші ще на два тижні роботи.');
    if (shop && low && s.phys.loc !== 'home') return pick('phLoc','У спальному районі найменша оренда. Це допоможе зберегти гроші.',{k:'home'});
    if (S.modelOf(s.target) !== 'free') {
      if (!S.hasFlag('pay')) return visit('dev','Перевірити оплату','Щоб продавати, потрібно підготувати функцію оплати.');
      if (s.company.form === 'none') return pick('go','Спершу виберіть форму компанії. Інакше оплата від клієнтів не надійде.',{to:'finance'},'Відкрити фінанси');
      const price = s.price[s.target];
      if (!price) return pick('cityPrice','Зараз ціна нульова. Виберіть додатну ціну для продажів.',{v:1});
      if (S.priceF() < .35 && Math.round(price*.9) < price) return pick('cityPrice','Ціна зависока для цієї групи. Невелика знижка може зацікавити більше людей.',{v:Math.round(price*.9)});
    }
    if (shop) return pick('phOpen','Звичайний графік не потребує доплат за довгі зміни.',{k:'std'});
    return keep(S.modelOf(s.target) === 'free' ? 'Доступ безкоштовний. Перевірте дохід від реклами наприкінці тижня.' : 'Поки залиште ціну й перевірте продажі в підсумку тижня.');
  }
  if (key === 'dev') {
    if (p.queue.length) return visit('hq','Обрати план роботи','Завдання вже в черзі. ' + (tired ? 'Спершу відновіть сили.' : 'Виділіть час на продукт.'));
    if (!p.launched && S.canLaunch()) return visit('app','Перейти до запуску','Перша версія вже готова. Її можна показати людям.');
    const advice = upgradeAdvice(S,Object.keys(S.I.features).filter(id => !S.has(id)));
    return advice ? pick('queue',advice.why,{id:advice.id}) : keep('Усі покращення готові. Перевірте результат у кінці тижня.');
  }
  if (key === 'mkt') {
    if (s.mkt.events > 0 && S.totalHours() + s.mkt.events > HOURS) return pick('cityEventsOff','Заходи перевантажують команду. Звільніть ' + s.mkt.events + ' год і заощадьте 1 800 ₴ на тиждень.',{},'Вимкнути заходи');
    if (s.mkt.ads > 0 && (low || !p.launched || scarce)) return pick('cityAds','Оголошення коштують ' + money(s.mkt.ads) + ' щотижня. Зараз краще заощадити.',{v:0});
    if (!p.launched) return visit('app','Підготувати запуск','Спершу дайте людям можливість купити продукт.');
    if (shop && scarce) return visit('srv','Перевірити склад','Спершу переконайтеся, що товару вистачить новим покупцям.');
    if (s.flags.boost?.week === s.week && s.flags.boost.key !== 'crowd' && (tired || p.queue.length)) return keep('Ви вже обрали бонус на цей тиждень. Фестиваль замінить його.','Зберегти свій бонус');
    return pick('pickBoost','Фестиваль приведе людей без витрат на оголошення.',{k:'crowd'});
  }
  if (key === 'srv' && shop) {
    if (incoming) return keep('Уже їде ' + incoming + ' шт. Дочекайтеся поставки, щоб не замовити зайвого.','Дочекатися поставки');
    if (!scarce) return keep('Запас є. Подивіться, скільки продасте цього тижня, перед новою закупівлею.','Поки не замовляти');
    if (!inventory) return pick('go','Для пристроїв потрібна виробнича партія. Перевірте ціну перед замовленням.',{to:'finance'});
    const n = orderSizes(S)[0], cost = n * unitCost(S,phys(S).sup);
    if (s.cash < cost) return keep('На найменшу партію бракує ' + money(cost - s.cash) + '. Збережіть кошти.');
    return pick('phOrder','Залишилося ' + stock + ' шт. Мала партія коштує найменше — ' + money(cost) + '.',{n});
  }
  if (key === 'srv') {
    const id = Object.keys(S.I.features).find(id => S.feature(id).infra && !p.queue.includes(id));
    if (S.activeUsers() > 6300 && !S.hasFlag('infra') && id) return pick('queue','Навантаження вище 70%. Посилення серверів зменшить ризик збоїв.',{id});
    return visit('dev','Переглянути чергу',S.hasFlag('infra') ? 'Сервери вже посилено. Можна зайнятися іншими функціями.' : 'Перевірте, які завдання вже виконує команда.');
  }
  if (key === 'sup' && shop) return scarce || incoming ?
    visit('srv','Перевірити запас',incoming ? 'Товар уже їде. Звірте запас перед новою покупкою.' : 'Товару мало. Спершу перевірте вартість поповнення.') :
    visit('app','Перейти в магазин','Товар є. Перевірте графік магазину й ціну.');
  if (key === 'sup') {
    if (p.bugs > 15) return visit('dev','Перевірити продукт','Накопичилися помилки. Перевірте, над чим працює команда.');
    if (!low && S.activeUsers() > 30 && !s.team.some(m => m.role === 'support' && !m.leaving) && (s.flags.meets || 0) < 3) {
      const candidate = s.candidates.find(c => c.role === 'support' && !c.seen);
      if (candidate) return pick('meet','Клієнтів уже понад 30. Дізнайтеся рівень кандидата без зобов’язання наймати.',{id:candidate.id});
    }
    return visit('hq','Почути клієнтів','Розмови допоможуть зрозуміти, якої підтримки бракує.');
  }
  if (key === 'rival') {
    const deal = S.suggestedDeal();
    if (deal?.id === branch) return pick('buyRival','Після угоди вистачить грошей на чотири тижні роботи за нинішніх витрат.',{id:deal.id});
    const price = s.price[s.target];
    if (p.launched && !low && S.modelOf(s.target) !== 'free' && S.priceF() < .3 && Math.round(price*.9) < price)
      return pick('bpCut','Покупцям дорого. Знижка може допомогти, але кожен продаж принесе менше.');
    return !p.launched || S.appeal(s.target) < .4 ? visit('dev','Покращити продукт','Корисна функція допоможе виділитися без знижки.') :
      visit('mkt','Розповісти про себе','Продукт уже привабливий. Спробуйте запросити нових людей.');
  }
}

// Порада веде до картки, але не натискає її за гравця.
export function showAdvice(S, key, panel) {
  const advice = buildingAdvice(S,key,Number(panel.querySelector('[data-company]')?.dataset.company) || 1);
  if (!advice) return;
  const header = panel.closest('.cb').querySelector('.cb-h0');
  const { act, attrs, title, why } = advice;
  const signature = JSON.stringify(advice);
  if (panel.dataset.advice === signature) return;
  panel.dataset.advice = signature;
  header.querySelector('.cb-guide')?.remove();
  panel.querySelector('[data-suggestion]')?.remove();
  const old = panel.querySelector('.recommended');
  if (old) {
    old.classList.remove('recommended');
    old.removeAttribute('aria-describedby');
    old.querySelector('.rec-tag')?.remove();
  }
  let target = [...panel.querySelectorAll('button[data-act]:enabled')].find(button =>
    button.dataset.act === act && Object.entries(attrs).every(([name,v]) => button.dataset[name] === String(v)));
  if (!target && title) {
    target = document.createElement('button');
    target.type = 'button';
    target.className = 'cb-choice';
    Object.assign(target.dataset,{ act, suggestion:'1', ...attrs });
    const name = document.createElement('b');
    name.textContent = title;
    target.append(name);
    panel.prepend(target);
  }
  if (!target) return;
  const label = act === 'phOrder' ? 'Замовити ' + attrs.n + ' шт.' : target.querySelector('b')?.textContent || target.textContent.trim();
  const badge = document.createElement('span');
  badge.className = 'rec-tag';
  badge.textContent = '★ Раджу';
  target.prepend(badge);
  target.classList.add('recommended');
  target.setAttribute('aria-describedby','building-why');
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.className = 'cb-guide';
  const heading = document.createElement('b');
  heading.textContent = '★ ' + label + ' ↓';
  const reason = document.createElement('span');
  reason.id = 'building-why';
  reason.textContent = why;
  jump.append(heading,reason);
  jump.addEventListener('click', () => {
    panel.scrollTop += target.getBoundingClientRect().top - panel.getBoundingClientRect().top - 10;
    target.focus({preventScroll:true});
  });
  header.append(jump);
}
