// Симулятор стартапу · місії міста: короткі цілі, що ведуть гравця від першого клієнта до стабільного бізнесу.
// Нічого не змінюють у розрахунках: лише показують прогрес і відзначають виконане (flags.missions).
import { esc } from './ui.js';
import { icon } from './icons.js';
import { survived } from './crises.js';

// [id, назва, пояснення, прогрес: S => [поточне, ціль]]
export const MISSIONS = [
  ['launch', 'Запустіть продукт', 'Клікніть на «Розробку», додайте функцію в чергу. Коли вона готова, клікніть на «Застосунок» і запустіть.', S => [S.s.product.launched ? 1 : 0, 1]],
  ['users10', 'Перші 10 клієнтів', 'Клікніть на «Маркетинг» і задайте бюджет реклами, а в «Штабі» залиште години на розмови з клієнтами.', S => [S.activeUsers(), 10]],
  ['paid1', 'Перший платний клієнт', 'Хтось має заплатити вам реальні гроші: потрібен запущений продукт і ціна в «Застосунку».', S => [S.paidUsers(), 1]],
  ['feat3', 'Три функції в продукті', 'Клікніть на «Розробку» й додайте ще функції в чергу, а потім дочекайтесь їхньої готовності.', S => [S.s.product.built.length, 3]],
  ['ads', 'Запустіть рекламу', 'Клікніть на «Маркетинг»: задайте бюджет реклами чи замовте допис у блогера.', S => [((S.s.mkt.ads || 0) + (S.s.mkt.bloggers || 0)) > 0 ? 1 : 0, 1]],
  ['team1', 'Перша людина в команді', 'Клікніть на «Розробку» чи «Маркетинг» і знайдіть кандидата в списку.', S => [S.s.team.filter(m => !m.leaving).length, 1]],
  ['users100', '100 клієнтів', 'Продовжуйте розвивати продукт і рекламу.', S => [S.activeUsers(), 100]],
  ['profit', 'Прибутковий тиждень', 'Виручка за тиждень має перевищити витрати.', S => { const h = S.s.history.at(-1); return [h && h.rev > h.cost ? 1 : 0, 1]; }],
  ['nps30', 'Клієнти вас люблять', 'NPS від 30: якісний продукт і добра підтримка.', S => [Math.max(0, S.nps()), 30]],
  ['runway16', 'Запас на чотири місяці', 'Грошей має вистачати хоча б на 16 тижнів. Рахується після перших чотирьох тижнів гри.', S => { if (S.s.week < 4) return [0, 16]; const r = S.runwayWeeks(); return [r === Infinity ? 16 : Math.min(16, Math.max(0, Math.floor(r))), 16]; }],
  ['users1000', '1000 клієнтів', 'Справжній масштаб: час міняти сервери й команду.', S => [S.activeUsers(), 1000]],
  ['crisis1', 'Переживіть першу кризу', 'Коли прийде погана новина (конкурент, помилки, скарга), оберіть відповідь у штабі.', S => [survived(S), 1]],
  // лише для фізичного формату
  ['order1', 'Перша партія товару', 'На складі замовте товар: без запасу покупці йдуть без покупки.', S => [S.s.phys?.orders || 0, 1], 'physical'],
  ['second', 'Друга точка', 'Відкрийте другу точку в магазині: масштаб потребує грошей.', S => [(S.s.phys?.points || 1) >= 2 ? 1 : 0, 1], 'physical'],
];
const was = (S, id) => !!S.s.flags.missions?.[id]; // читання не створює стан: інакше перший показ карточки стирав би «мовчання» для старих збережень
export const missionState = S => MISSIONS.filter(m => !m[4] || m[4] === S.s.flags.format).map(([id, t, d, f]) => { const [c, g] = f(S); return { id, t, d, c: Math.min(c, g), g, ok: c >= g, was: was(S, id) }; });
// відмічає щойно виконані й повертає їх (викликається поза розміткою)
export function newlyDone(S) {
  const first = !S.s.flags.missions, out = [], d = (S.s.flags.missions ||= {});
  for (const m of missionState(S)) if (m.ok && !m.was) { d[m.id] = S.s.week + 1; if (!first) out.push(m); } // у старих збереженнях уже виконане позначаємо мовчки
  return out;
}
export function missionsCard(S) {
  const all = missionState(S), open = all.filter(m => !m.was && !m.ok).slice(0, 3), n = all.filter(m => m.was || m.ok).length;
  const row = m => `<li class="ms"><span class="ms-t"><b>${esc(m.t)}</b><small>${esc(m.d)}</small></span><span class="ms-b" role="meter" aria-valuemin="0" aria-valuemax="${m.g}" aria-valuenow="${m.c}" aria-label="${esc(m.t)}"><i style="width:${Math.round(m.c / m.g * 100)}%"></i></span><small class="ms-n">${m.g > 1 ? `${Math.round(m.c)} з ${m.g}` : m.c ? 'готово' : 'не зроблено'}</small></li>`;
  return `<section class="lv-ms" aria-label="Місії"><h2>${icon('flag', 16)} Місії <span>${n} з ${all.length}</span></h2>${open.length ? `<ul>${open.map(row).join('')}</ul>` : `<p class="ms-all">${icon('award', 18)} Усі місії виконано. Ви збудували справжній бізнес.</p>`}</section>`;
}
