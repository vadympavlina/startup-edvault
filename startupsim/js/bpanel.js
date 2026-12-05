// Симулятор стартапу · панель будівлі в «Місті компанії»: керування з картинки. Нових правил тут немає:
// кожна кнопка викликає ту саму дію, що й відповідний розділ (години, ціна, бюджети, черга функцій, листи).
import { esc } from './ui.js';
import { icon } from './icons.js';
import { money, num, pct, HOURS } from './sim.js';
import { CHANNELS, roleName } from './data.js';
import { crisisOf } from './crises.js';
import { LOC, OPEN, SUP, phys, rentNow, trafficNow, ownStock, orderSizes, unitCost, secondCost, mods, BUILD, MAX_LVL, REFUND, builds, buildInfo, buildCost, upCost, upkeepNow, trafficBoost } from './physical.js';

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
  app: { n: 'Магазин', d: 'Локація, години роботи, ціна й друга точка.', go: 'pricing', goT: 'До цін', c: '#c0508f' },
  dev: { n: 'Виробництво', d: 'Що вдосконалює команда в товарі.', c: '#7a6a55' },
  srv: { n: 'Склад', d: 'Запас товару, постачальник і замовлення.', c: '#8a8f99', go: 'dash', goT: 'На головну' },
  mkt: { n: 'Реклама', d: 'Вивіски й реклама привертають покупців.' },
  sup: { n: 'Доставка', d: 'Скільки товару в дорозі й що з поставкою.', c: '#2f8f83' },
};
const HR = [['product', 'Продукт', 'code'], ['customers', 'Клієнти', 'users'], ['content', 'Соцмережі', 'heart'], ['sales', 'Продажі', 'phone'], ['invest', 'Інвестори', 'handshake'], ['freelance', 'Підробіток', 'laptop'], ['rest', 'Відпочинок', 'sun']];
// наймання прямо з панелі: ті самі дії, що в розділі «Команда» (співбесіда, пропозиція, підвищення, звільнення)
function people(S, roles, what) {
  const s = S.s, team = s.team.filter(m => !m.leaving && roles.includes(m.role)), cands = s.candidates.filter(c => roles.includes(c.role));
  const mem = m => `<div class="cb-p"><div><b>${esc(m.name)}</b><small>${esc(roleName(m.role, m.fem))}, рівень ${m.skill} з 5 · ${money(m.salary)}/міс</small><div class="cb-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(m.morale)}" aria-label="Настрій"><i style="width:${Math.round(m.morale)}%;${m.morale < 40 ? 'background:#d64545' : ''}"></i></div><small>настрій ${Math.round(m.morale)}%</small></div>${m.cofounder || m.intern ? '' : `<span class="cb-a"><button class="btn sm" data-act="raise" data-id="${esc(m.id)}">+10%</button><button class="btn sm ghost danger" data-act="fire" data-id="${esc(m.id)}">Звільнити</button></span>`}</div>`;
  const cand = c => `<div class="cb-p"><div><b>${esc(c.name)}</b><small>${esc(roleName(c.role, c.fem))}, ${c.seen ? 'рівень ' + c.skill + ' з 5' : 'рівень ' + c.lo + '–' + c.hi + ' (уточніть на співбесіді)'}</small><small>хоче ${money(c.ask)} на місяць</small></div><span class="cb-a">${c.seen ? '' : '<button class="btn sm" data-act="meet" data-id="' + esc(c.id) + '">Співбесіда</button>'}<button class="btn sm primary" data-act="offer" data-id="${esc(c.id)}">Запропонувати</button></span></div>`;
  return `${sec('Люди: ' + what)}${team.length ? team.map(mem).join('') : info('Поки нікого немає: ви робите все самі.')}
  ${sec('Кандидати')}${cands.length ? cands.map(cand).join('') : info('Зараз немає кандидатів на ці ролі. Список оновлюється раз на чотири тижні.')}
  <p class="cb-n">Співбесід цього тижня: ${3 - (s.flags.meets || 0)}. Замість частини зарплати можна запропонувати частку компанії.</p>`;
}
const tile = (l, v, cls = '') => `<div class="cb-t"><small>${esc(l)}</small><b class="${cls}">${v}</b></div>`;
const sec = t => `<h3 class="cb-s">${esc(t)}</h3>`;
const info = t => `<p class="cb-i">${icon('info', 15)}<span>${t}</span></p>`;
const out = (id, t) => `<output data-out="${id}">${t}</output>`;

function hq(S) {
  const s = S.s, used = S.totalHours() + (s.mkt.events || 0), over = used > HOURS, pend = s.inbox.filter(m => m.choices && m.chosen == null);
  const letters = pend.map(m => { const cr = crisisOf(m); return `<div class="cb-l ${cr.tone === 'bad' ? 'cb-bad' : cr.tone === 'good' ? 'cb-good' : ''}"><span class="cb-tag">${cr.tone === 'bad' ? 'Криза' : cr.tone === 'good' ? 'Нагода' : 'Лист'}: ${esc(cr.t)}</span><b>${icon('mail', 15)} ${esc(m.title)}</b><p>${esc(String(m.body || '').slice(0, 220))}</p>${m.choices.map((c, i) => `<button class="btn sm ${i === 0 ? 'primary' : ''}" data-act="choose" data-id="${esc(m.id)}" data-i="${i}">${esc(c)}</button>`).join('')}${m.until != null ? `<small>Вирішіть до кінця тижня ${m.until + 1}.</small>` : ''}</div>`; }).join('');
  const rows = HR.map(([k, t, ic]) => { const v = s.hours[k] || 0; return `<div class="cb-h"><span>${icon(ic, 15)} ${t}</span><span class="hr-pm"><button class="ib" data-act="hrs" data-k="${k}" data-d="-1" aria-label="${t}: менше" ${v <= 0 ? 'disabled' : ''}>${icon('minus', 16)}</button><output>${v} год</output><button class="ib" data-act="hrs" data-k="${k}" data-d="1" aria-label="${t}: більше" ${v >= 40 ? 'disabled' : ''}>${icon('plus', 16)}</button></span></div>`; }).join('');
  const segs = S.segIds.map(k => `<button class="cb-sg ${s.target === k ? 'on' : ''}" data-act="target" data-k="${k}" aria-pressed="${s.target === k}"><b>${esc(S.seg(k).short)}</b><small>${S.seg(k).b2b ? 'організації' : 'люди'}</small></button>`).join('');
  return `<div class="cb-ts">${tile('Години', `${used} з ${HOURS}`, over ? 'bad' : '')}${tile('Сили', Math.round(s.founder.energy) + '%', s.founder.energy < 35 ? 'bad' : 'good')}${tile('Листи', pend.length, pend.length ? 'bad' : '')}</div>
  ${letters ? sec('Листи, що чекають рішення') + letters : ''}
  ${sec('Ваш тиждень')}${rows}${over ? info('Годин більше, ніж у тижні: сили падатимуть.') : ''}<button class="btn sm" data-act="autoHours">${icon('bolt', 14)} Підібрати за мене</button>
  ${S.segIds.length > 1 ? sec('Головні клієнти') + `<div class="cb-sgs">${segs}</div>` : ''}`;
}
function app(S) {
  const s = S.s, p = s.product, ms = S.I.models.filter(m => m !== 'b2b'), k = s.target, G = S.seg(k), max = Math.max(200, Math.round(s.price[k] * 3 / 10) * 10);
  const free = s.model === 'free' && !G.b2b;
  return `<div class="cb-ts">${tile('Якість', Math.round(p.quality) + '%')}${tile('Функцій', p.built.length, 'good')}${tile('NPS', S.nps(k), S.nps(k) < 0 ? 'bad' : '')}</div>
  ${!p.launched ? `<div class="cb-l"><b>${icon('rocket', 15)} Продукт ще не запущено</b><p>${S.canLaunch() ? 'Можна запускатися: клієнти вже зможуть користуватись.' : 'Спершу побудуйте хоча б одну функцію в «Розробці».'}</p><button class="btn sm primary" data-act="launch" ${S.canLaunch() ? '' : 'disabled'}>${icon('rocket', 14)} Запустити продукт</button></div>` : ''}
  ${sec('Ціна для «' + G.short + '»')}<div class="cb-sl"><input type="range" min="0" max="${max}" step="${max > 5000 ? 100 : 10}" value="${s.price[k]}" data-in="price" data-k="${k}" ${free ? 'disabled' : ''} aria-label="Ціна для ${esc(G.short)}">${out('p-' + k, money(s.price[k]) + (S.I.kind === 'hardware' ? '/шт' : '/міс'))}</div>
  <p class="cb-i">${icon('info', 15)}<span>Привабливість ціни: ${out('pf-' + k, pct(S.priceF(k)))}. Дорожче дає більше з клієнта, але менше клієнтів.</span></p>
  ${ms.length > 1 && !G.b2b ? sec('Як заробляєте') + `<div class="cb-sgs">${ms.map(m => `<button class="cb-sg ${s.model === m ? 'on' : ''}" data-act="model" data-k="${m}" aria-pressed="${s.model === m}"><b>${esc(S.model(m).t)}</b></button>`).join('')}</div>` : ''}`;
}
function dev(S) {
  const phy = S.s.flags.format === 'physical', p = S.s.product, team = S.s.team.filter(m => !m.leaving && (m.role === 'dev' || m.role === 'design'));
  const row = (id, where) => { const f = S.feature(id); if (!f) return ''; const pr = Math.min(1, (p.progress[id] || 0) / Math.max(1, f.cost));
    return `<div class="cb-f"><div><b>${esc(f.t)}</b>${where === 'q' ? `<div class="cb-bar"><i style="width:${Math.round(pr * 100)}%"></i></div><small>${Math.round(pr * 100)}%</small>` : `<small>${esc(f.desc || '')}</small>`}</div>${where === 'q' ? `<span class="cb-a"><button class="ib" data-act="qUp" data-id="${esc(id)}" aria-label="Вище">${icon('up', 15)}</button><button class="ib" data-act="qDown" data-id="${esc(id)}" aria-label="Нижче">${icon('down', 15)}</button>${id === '_custom' ? '' : `<button class="ib" data-act="unqueue" data-id="${esc(id)}" aria-label="Прибрати">${icon('x', 15)}</button>`}</span>` : `<button class="btn sm" data-act="queue" data-id="${esc(id)}">${icon('plus', 13)} У роботу</button>`}</div>`; };
  const backlog = Object.keys(S.I.features).filter(id => !S.has(id) && !p.queue.includes(id)).slice(0, 4);
  return `<div class="cb-ts">${tile('Людей', team.length + 1)}${tile('У черзі', p.queue.length)}${tile('Помилок', Math.round(p.bugs), p.bugs > 40 ? 'bad' : '')}</div>
  ${sec('Зараз у роботі')}${p.queue.length ? p.queue.map(id => row(id, 'q')).join('') : info(phy ? 'Черга порожня. Додайте покращення товару нижче.' : 'Черга порожня. Додайте функцію нижче.')}
  ${people(S, ['dev', 'design'], phy ? 'виробництво й дизайн' : 'розробка й дизайн')}
  ${backlog.length ? sec('Можна додати') + backlog.map(id => row(id, 'b')).join('') : ''}`;
}
function mkt(S) {
  const m = S.s.mkt, total = (m.ads || 0) + (m.bloggers || 0) * (CHANNELS.bloggers.post || 0);
  const sl = (k, t, min, max, step, v, fmt, ic) => `<div class="cb-sl2"><label>${icon(ic, 15)} ${esc(t)}${out('b-' + k, fmt(v))}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-in="budget" data-k="${k}" aria-label="${esc(t)}"></div>`;
  return `<div class="cb-ts">${tile('Реклама', money(m.ads || 0))}${tile('Блогерів', m.bloggers || 0)}${tile('Клієнт коштує', Number.isFinite(S.cac()) && S.cac() ? money(S.cac()) : '—')}</div>
  ${sec('Канали')}${sl('ads', CHANNELS.ads.t, 0, 100000, 2000, m.ads || 0, v => money(v) + '/тиж', 'target')}${sl('events', CHANNELS.events.t, 0, 20, 2, m.events || 0, v => v + ' год/тиж', 'users')}${sl('referral', CHANNELS.referral.t, 0, Math.max(100, Math.round(S.s.price[S.s.target] * 1.5 / 10) * 10), 10, m.referral || 0, v => (v ? money(v) : 'вимкнено'), 'gift')}
  <div class="cb-h"><span>${icon('mic', 15)} Блогери, допис ${money(CHANNELS.bloggers.post)}</span><span class="hr-pm"><button class="ib" data-act="blog" data-d="-1" aria-label="Менше">${icon('minus', 16)}</button><output>${m.bloggers || 0}</output><button class="ib" data-act="blog" data-d="1" aria-label="Більше">${icon('plus', 16)}</button></span></div>
  ${info('Рекламу варто підкріпити продуктом: без запуску гроші йдуть даремно. Витрати цього тижня: ' + money(total) + '.')}
  ${people(S, ['mkt', 'sales'], 'маркетинг і продажі')}`;
}
function rival(S) {
  const s = S.s, k = s.target, G = S.seg(k), list = (S.I.competitors || []).map(c => ({ t: c.t, w: c.seg?.[k] || 0, price: c.price })).sort((a, b) => b.w - a.w);
  const press = (s.comp[k] || 0) > 0, ap = S.appeal(k), str = Math.min(1, S.compOf(k));
  return `<div class="cb-ts">${tile('Сила ринку', pct(str), str > .5 ? 'bad' : '')}${tile('Ваша привабливість', pct(ap), ap > .4 ? 'good' : '')}${tile('Тиск зараз', press ? 'є' : 'нема', press ? 'bad' : 'good')}</div>
  ${sec('Хто бореться за «' + G.short + '»')}${list.length ? list.map(c => `<div class="cb-f"><div><b>${esc(c.t)}</b><div class="cb-bar"><i style="width:${Math.round(Math.min(1, c.w) * 100)}%;background:#8a3a3a"></i></div><small>${c.w ? 'сила ' + pct(Math.min(1, c.w)) : 'вас не торкається'}${c.price ? ', ціна ' + money(c.price) : ', безкоштовно'}</small></div></div>`).join('') : info('Прямих конкурентів не видно.')}
  ${sec('Що можна зробити')}<button class="btn sm" data-act="bpCut" ${s.price[k] > 0 && s.model !== 'free' ? '' : 'disabled'}>${icon('tag', 14)} Знизити ціну на 10%</button>
  ${info('Знижка приваблює, але лишає менше з клієнта. Надійніша відповідь: кращий продукт (розробка) і чесна реклама.')}`;
}
function sup(S) {
  const team = S.s.team.filter(m => !m.leaving && m.role === 'support'), u = S.activeUsers(), c = S.caps();
  return `<div class="cb-ts">${tile('Людей', team.length)}${tile('Клієнтів', num(u))}${tile('Вплив', '+' + Math.round(S.supportBoost() * 100) + '%', 'good')}</div>
  ${info('Підтримка знижує відтік: люди менше йдуть, коли їм швидко допомагають.')}
  ${people(S, ['support'], 'підтримка')}${c ? '' : ''}`;
}
function srv(S) {
  const infra = S.hasFlag('infra'), u = S.activeUsers(), lim = infra ? 90000 : 9000, load = Math.min(100, Math.round(u / lim * 100));
  return `<div class="cb-ts">${tile('Клієнтів', num(u))}${tile('Хмара', infra ? 'масштаб' : 'базова', infra ? 'good' : '')}${tile('Навантаж.', load + '%', load > 70 ? 'bad' : '')}</div>
  <div class="cb-bar big"><i style="width:${load}%;${load > 70 ? 'background:#d64545' : ''}"></i></div>
  ${infra ? info('Масштабування серверів уже зроблено: сервіс витримає наплив.') : info('Коли клієнтів стане багато, базові сервери можуть не впоратись. Функція «Масштабування серверів» у розробці це виправить.')}`;
}

const card = (act, k, on, t, d, extra = '') => `<button type="button" class="cb-pc ${on ? 'on' : ''}" data-act="${act}" data-k="${k}" aria-pressed="${on}"><b>${esc(t)}</b><small>${esc(d)}</small>${extra}</button>`;
function shopP(S) {
  const p = phys(S), s = S.s, k = s.target, G = S.seg(k), max = Math.max(200, Math.round(s.price[k] * 3 / 10) * 10);
  return `<div class="cb-ts">${tile('Потік', '×' + (Math.round(trafficNow(S) * 100) / 100), trafficNow(S) >= 1 ? 'good' : 'bad')}${tile('Оренда й зміни', money(rentNow(S)))}${tile('Точок', p.points)}</div>
  ${mods(S).length ? mods(S).map(m => info('Зараз діє: ' + esc(m.t) + ', потік ×' + m.traffic + ' до кінця тижня ' + (m.until + 1) + '.')).join('') : ''}
  ${sec('Де магазин')}<div class="cb-pcs">${Object.entries(LOC).map(([id, l]) => card('phLoc', id, p.loc === id, l.t, l.d, `<em>від ${money(l.min)} на тиждень, потік ×${l.traffic}</em>`)).join('')}</div>
  ${sec('Години роботи')}<div class="cb-pcs">${Object.entries(OPEN).map(([id, o]) => card('phOpen', id, p.open === id, o.t, o.d, `<em>${o.min ? 'від ' + money(o.min) + ' на тиждень' : 'без доплат'}, потік ×${o.traffic}</em>`)).join('')}</div>
  ${sec('Ціна для «' + G.short + '»')}<div class="cb-sl"><input type="range" min="0" max="${max}" step="${max > 5000 ? 100 : 10}" value="${s.price[k]}" data-in="price" data-k="${k}" aria-label="Ціна для ${esc(G.short)}">${out('p-' + k, money(s.price[k]) + (S.I.kind === 'hardware' ? '/шт' : '/міс'))}</div>
  ${sec('Масштабування')}${p.points >= 2 ? info('Друга точка працює: потік більший на 60%, але оренда подвоєна.') : `<div class="cb-l"><b>${icon('building', 15)} Друга точка</b><p>Відкрийте точку в іншому районі: потік ще на 60% більший, але оренда подвоїться. Потрібно ${money(secondCost(S))}.</p><button class="btn sm primary" data-act="phSecond" ${s.cash >= secondCost(S) ? '' : 'disabled'}>${icon('plus', 14)} Відкрити за ${money(secondCost(S))}</button></div>`}`;
}
function storeP(S) {
  const p = phys(S), own = ownStock(S), eng = S.s.stock?.units || 0, st = own ? p.stock : eng, lim = 120, pct2 = Math.min(100, Math.round(st / lim * 100)), last = p.last;
  if (!own) return `<div class="cb-ts">${tile('Запас', st + ' шт.', st < 15 ? 'bad' : 'good')}${tile('Постачальник', 'у розділі')}${tile('Точок', p.points)}</div>${info('Для пристроїв склад і партії ведуться в розділі «Склад і виробництво».')}`;
  return `<div class="cb-ts">${tile('Запас', st + ' шт.', st < 15 ? 'bad' : 'good')}${tile('У дорозі', p.incoming + ' шт.')}${tile('Втрачено', (last?.lost || 0) + ' шт.', last?.lost ? 'bad' : '')}</div>
  <div class="cb-bar big" role="meter" aria-valuemin="0" aria-valuemax="${lim}" aria-valuenow="${st}" aria-label="Запас товару"><i style="width:${pct2}%;${st < 15 ? 'background:#d64545' : ''}"></i></div>
  ${st < 15 ? `<p class="cb-i cb-warn">${icon('alert', 15)}<span>Товар закінчується: покупці йтимуть без покупки. Замовте партію.</span></p>` : ''}
  ${sec('Замовити партію')}<div class="cb-ord">${orderSizes(S).map(n => `<button class="btn sm" data-act="phOrder" data-n="${n}" ${S.s.cash >= n * unitCost(S, p.sup) ? '' : 'disabled'}><b>${n} шт.</b><small>${money(n * unitCost(S, p.sup))}</small></button>`).join('')}</div>
  ${p.incoming ? info('Замовлення в дорозі приїде наступного тижня' + (SUP[p.sup].late > .1 ? ', але цей постачальник інколи затримує.' : '.')) : info('Замовляйте заздалегідь: товар приїжджає лише наступного тижня.')}
  ${sec('Постачальник')}<div class="cb-pcs">${Object.entries(SUP).map(([id, o]) => card('phSup', id, p.sup === id, o.t, o.d, `<em>${money(unitCost(S, id))} за штуку</em>`)).join('')}</div>`;
}
function deliveryP(S) {
  const p = phys(S), team = S.s.team.filter(m => !m.leaving && m.role === 'support');
  return `<div class="cb-ts">${tile('У дорозі', p.incoming + ' шт.')}${tile('Кур’єрів', team.length)}${tile('Запас', p.stock + ' шт.', p.stock < 15 ? 'bad' : 'good')}</div>${info(p.incoming ? 'Фургон їде зі складу в магазин: подивіться на карту.' : 'Зараз нічого не їде. Замовте партію на складі.')}
  ${people(S, ['support'], 'доставка й підтримка')}`;
}
const BODY = { hq, app, dev, srv, mkt, sup, rival };
const BODY_P = { ...BODY, app: shopP, srv: storeP, sup: deliveryP };

function builtPanel(S, id) { // споруда, яку збудував гравець
  const x = builds(S).items.find(y => y.id === id); if (!x) return '';
  const T = BUILD[x.t], up = x.lvl < MAX_LVL ? upCost(S, x) : 0, back = Math.round((x.paid || buildCost(S, x.t)) * REFUND), keep = Math.round(buildCost(S, x.t) * .04 * x.lvl);
  return `<aside class="lv-side cb" aria-label="${esc(T.t)}" style="--bc:#e8b86b"><header class="cb-h0"><h2>${esc(T.t)}</h2><p>${esc(T.d)}</p><button class="ib cb-x" data-act="bpClose" aria-label="Закрити панель">${icon('x', 18)}</button></header>
    <div class="cb-b"><div class="cb-ts">${tile('Рівень', x.lvl + ' з ' + MAX_LVL)}${tile('Утримання', money(keep) + '/тиж.')}${tile('Потік міста', '×' + (Math.round(trafficBoost(S) * 100) / 100), trafficBoost(S) > 1 ? 'good' : '')}</div>
    ${info(buildInfo(S, x) + '.')}
    ${x.lvl < MAX_LVL ? `<button class="btn sm" data-act="bUp" data-id="${x.id}" ${S.s.cash >= up ? '' : 'disabled'}>Покращити за ${money(up)}</button>` : info('Це найвищий рівень.')}
    <button class="btn sm" data-act="bDel" data-id="${x.id}">Знести і повернути ${money(back)}</button>
    <p class="cb-i">${icon('info', 15)}<span>Усі споруди разом: утримання ${money(upkeepNow(S))} на тиждень.</span></p></div></aside>`;
}
export function buildingPanel(S, key) {
  if (String(key).startsWith('b:')) return builtPanel(S, +String(key).slice(2));
  const phy = S.s.flags.format === 'physical', b = BP[key] && { ...BP[key], ...(phy ? PHP[key] : {}) }; if (!b) return '';
  return `<aside class="lv-side cb" aria-label="${esc(b.n)}" style="--bc:${b.c}">
    <header class="cb-h0"><h2>${esc(b.n)}</h2><p>${esc(b.d)}</p><button class="ib cb-x" data-act="bpClose" aria-label="Закрити панель">${icon('x', 18)}</button></header>
    <div class="cb-b">${(phy ? BODY_P : BODY)[key](S)}</div>
    <button class="btn sm" data-act="go" data-to="${b.go}">${esc(b.goT)}</button></aside>`;
}
