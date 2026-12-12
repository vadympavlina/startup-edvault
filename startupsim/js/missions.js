// Симулятор стартапу · місії міста: короткі цілі, що ведуть гравця від першого клієнта до стабільного бізнесу.
// Нічого не змінюють у розрахунках: лише показують прогрес і відзначають виконане (flags.missions).
import { esc } from './ui.js';
import { icon } from './icons.js';
import { survived } from './crises.js';

// Назви будівель у місті залежать від формату бізнесу: у фізичному «Розробка» це «Виробництво», «Застосунок» це «Магазин» тощо
const NM = {
  online: { dev: '«Розробку»', app: '«Застосунок»', appIn: '«Застосунку»', mkt: '«Маркетинг»', hq: '«Штабі»', cust: 'клієнтів', cust1: 'клієнт', imp: 'функцію', imps: 'функції', ready: 'вона готова', scale: 'час міняти сервери й команду', open: 'запущений продукт' },
  physical: { dev: '«Виробництво»', app: '«Магазин»', appIn: '«Магазині»', mkt: '«Рекламу»', hq: '«Офісі»', cust: 'покупців', cust1: 'покупець', imp: 'покращення', imps: 'покращення', ready: 'воно готове', scale: 'час думати про другу точку й команду', open: 'відкритий магазин' },
};
const nm = S => NM[S.s.flags.format === 'physical' ? 'physical' : 'online'];
// [id, назва, пояснення, прогрес: S => [поточне, ціль]]; назва й пояснення — рядки або функції від назв формату
export const MISSIONS = [
  ['launch', 'Запустіть продукт', N => `Натисніть на ${N.dev}, додайте ${N.imp} в чергу. Коли ${N.ready}, натисніть на ${N.app} і запустіть.`, S => [S.s.product.launched ? 1 : 0, 1]],
  ['users10', N => `Перші 10 ${N.cust}`, N => `Натисніть на ${N.mkt} і задайте бюджет реклами, а в ${N.hq} залиште години на розмови з ${N.cust === 'клієнтів' ? 'клієнтами' : 'покупцями'}.`, S => [S.activeUsers(), 10]],
  ['paid1', N => `Перший платний ${N.cust1}`, N => `Хтось має заплатити вам реальні гроші: потрібен ${N.open} і ціна в ${N.appIn}.`, S => [S.paidUsers(), 1]],
  ['feat3', N => N.cust === 'клієнтів' ? 'Три функції в продукті' : 'Три покращення товару', N => `Натисніть на ${N.dev} й додайте ще ${N.imps} в чергу, а потім дочекайтесь їхньої готовності.`, S => [S.s.product.built.length, 3]],
  ['ads', 'Запустіть рекламу', N => `Натисніть на ${N.mkt}: задайте бюджет реклами чи замовте допис у блогера.`, S => [((S.s.mkt.ads || 0) + (S.s.mkt.bloggers || 0)) > 0 ? 1 : 0, 1]],
  ['team1', 'Перша людина в команді', N => `Натисніть на ${N.dev} чи ${N.mkt} і знайдіть кандидата в списку.`, S => [S.s.team.filter(m => !m.leaving).length, 1]],
  ['users100', N => `100 ${N.cust}`, 'Продовжуйте розвивати продукт і рекламу.', S => [S.activeUsers(), 100]],
  ['profit', 'Прибутковий тиждень', 'Виручка за тиждень має перевищити витрати.', S => { const h = S.s.history.at(-1); return [h && h.rev > h.cost ? 1 : 0, 1]; }],
  ['nps30', N => N.cust === 'клієнтів' ? 'Клієнти вас люблять' : 'Покупці вас люблять', 'NPS від 30: якісний продукт і добра підтримка.', S => [Math.max(0, S.nps()), 30]],
  ['runway16', 'Запас на чотири місяці', 'Грошей має вистачати хоча б на 16 тижнів. Рахується після перших чотирьох тижнів гри.', S => { if (S.s.week < 4) return [0, 16]; const r = S.runwayWeeks(); return [r === Infinity ? 16 : Math.min(16, Math.max(0, Math.floor(r))), 16]; }],
  ['users1000', N => `1000 ${N.cust}`, N => `Справжній масштаб: ${N.scale}.`, S => [S.activeUsers(), 1000]],
  ['crisis1', 'Переживіть першу кризу', 'Коли прийде погана новина (конкурент, помилки, скарга), оберіть відповідь у штабі.', S => [survived(S), 1]],
  // лише для фізичного формату
  ['order1', 'Перша партія товару', 'На складі замовте товар: без запасу покупці йдуть без покупки.', S => [S.s.phys?.orders || 0, 1], 'physical'],
  ['second', 'Друга точка', 'Відкрийте другу точку в магазині: масштаб потребує грошей.', S => [(S.s.phys?.points || 1) >= 2 ? 1 : 0, 1], 'physical'],
];
const was = (S, id) => !!S.s.flags.missions?.[id]; // читання не створює стан: інакше перший показ карточки стирав би «мовчання» для старих збережень
const help = {
  launch: 'На головній натисніть «Прийняти замовлення». Перша версія з’явиться одразу.',
  users10: 'Виберіть безкоштовний «Фестиваль» і завершіть тиждень.',
  paid1: 'Перевірте ціну й оплату. Якщо гра запропонує відкрити ФОП, натисніть кнопку на головній.',
  feat3: 'На головній натисніть «Покращити продукт», виберіть картку й завершіть тиждень.',
};
export const missionState = S => { const N = nm(S), T = x => (typeof x === 'function' ? x(N) : x); return MISSIONS.filter(m => !m[4] || m[4] === S.s.flags.format).map(([id, t, d, f]) => { const [c, g] = f(S); return { id, t: T(t), d: S.s.flags.simStarted && !S.s.flags.classic && help[id] ? help[id] : T(d), c: Math.min(c, g), g, ok: c >= g, was: was(S, id) }; }); };
// відмічає щойно виконані й повертає їх (викликається поза розміткою)
export function newlyDone(S) {
  const first = !S.s.flags.missions, out = [], d = (S.s.flags.missions ||= {});
  for (const m of missionState(S)) if (m.ok && !m.was) { d[m.id] = S.s.week + 1; if (!first) out.push(m); } // у старих збереженнях уже виконане позначаємо мовчки
  return out;
}
export function missionsCard(S) {
  const all = missionState(S), open = all.filter(m => !m.was && !m.ok).slice(0, 3), n = all.filter(m => m.was || m.ok).length;
  const row = m => `<li class="ms"><span class="ms-t"><b>${esc(m.t)}</b><small>${esc(m.d)}</small></span><span class="ms-b" role="meter" aria-valuemin="0" aria-valuemax="${m.g}" aria-valuenow="${m.c}" aria-label="${esc(m.t)}"><i style="width:${Math.round(m.c / m.g * 100)}%"></i></span><small class="ms-n">${m.g > 1 ? `${Math.round(m.c)} з ${m.g}` : m.c ? 'готово' : 'Наступна ціль'}</small></li>`;
  return `<section class="lv-ms" aria-label="Місії"><h2>${icon('flag', 16)} Місії <span>${n} з ${all.length}</span></h2>${open.length ? `<ul>${open.map(row).join('')}</ul>` : `<p class="ms-all">${icon('award', 18)} Усі місії виконано. Ви збудували справжній бізнес.</p>`}</section>`;
}

const districts = ['Містечко мрій', 'Квартал майстрів', 'Площа винаходів', 'Місто зірок', 'Столиця ідей'];
const stamps = ['🚀', '🙌', '💎', '🛠️', '📣', '🤝', '🎪', '🪙', '💚', '🛡️', '🌍', '🌈', '📦', '🏪'];

const landmarks = ['Старт', 'Житловий квартал', 'Зелена вулиця', 'Діловий квартал', 'Проспект висоток'];
export function cityProgress(S) {
  const all = missionState(S), earned = all.filter(m => m.was || m.ok).length;
  const perLevel = S.s.flags.simStarted && !S.s.flags.classic ? 2 : 3;
  const level = Math.min(districts.length - 1, Math.floor(earned / perLevel));
  const next = level === districts.length - 1 ? 'Усе відкрито!' : landmarks[level + 1] + ' · ще ' + (perLevel - earned % perLevel) + ' ★';
  return { all, earned, level, next, unlocked: landmarks.slice(1, level + 1), cars: 2 + level * 2, walkers: 5 + level * 4 };
}

export function adventure(S) {
  const s = S.s, { all, earned, level, next, unlocked } = cityProgress(S);
  const badges = all.map((m, i) => {
    const got = m.ok || m.was;
    return `<li class="${got ? 'won' : ''}"><span aria-hidden="true">${got ? stamps[i] : '☆'}</span>${esc(m.t)}<small>${got ? 'Здобуто' : esc(m.d)}</small></li>`;
  }).join('');
  return `<section class="quest" aria-label="Розвиток міста">
    <div class="quest-head"><div class="quest-level"><strong>${level + 1}</strong><div><small>Рівень міста</small><h2>${districts[level]}</h2>${level ? `<small>✓ ${unlocked.at(-1)}</small>` : ''}</div></div>
    <div class="quest-road"><div aria-hidden="true">${districts.map((_, i) => `<i class="${i <= level ? 'lit' : ''}">★</i>`).join('')}</div><small>${next}</small></div>
    <details><summary>${icon('award',17)} Відзнаки ${earned}/${all.length}</summary><ul>${badges}</ul></details></div>
  </section>`;
}

export function weeklyBonuses(S) {
  const s = S.s;
  if (s.over) return '';
  const chosen = s.flags.boost?.week === s.week ? s.flags.boost.key : '';
  const boosts = [
    ['build', '🛠️', 'Майстерня', '+12 очок роботи'],
    ['crowd', '🎉', 'Фестиваль', '+350 до потоку людей'],
    ['rest', '🌳', 'Пікнік', '+25 енергії, до 100'],
  ];
  const selection = boosts.map(([key, symbol, title, effect]) =>
    `<button type="button" data-act="pickBoost" data-k="${key}" aria-pressed="${key === chosen}"><span aria-hidden="true">${symbol}</span><b>${title}${chosen === key ? ' ✓' : ''}</b><small>${effect}</small></button>`
  ).join('');
  return `<div class="quest-picks"><div><b>Бонус тижня</b><small>${chosen ? 'Можна змінити цього тижня' : 'Оберіть один безкоштовно'}</small></div>${selection}</div>`;
}
