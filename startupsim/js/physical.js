// Симулятор стартапу · фізичний формат бізнесу. Окремий шар над тижневим рушієм: після S.endWeek() гра дораховує те, чого немає
// в онлайні: оренду, потік людей залежно від локації й годин роботи, запас товару, якість постачальника, другу точку.
// Рушій (sim.js) не змінюється: цей шар лише коригує гроші й записує підсумок у s.phys.last та журнал. Без DOM.
import { money } from './sim.js';

export const LOC = {
  center: { t: 'Центр міста', d: 'Багато людей, але дорога оренда й конкуренти поруч.', traffic: 1.3, rent: 14000 },
  home: { t: 'Спальний район', d: 'Менше людей, зате дешева оренда й постійні клієнти.', traffic: .9, rent: 5500 },
  mall: { t: 'Торговий центр', d: 'Потік гарантовано, але великий відсоток і оренда.', traffic: 1.5, rent: 20000 },
};
export const OPEN = {
  std: { t: '10:00 – 20:00', d: 'Звичайний день. Витрат на людей небагато.', traffic: 1, cost: 0 },
  long: { t: '08:00 – 22:00', d: 'Довше: більше покупців, дорожчі зміни.', traffic: 1.18, cost: 4500 },
  full: { t: 'Цілодобово', d: 'Максимум покупців, але втомлена команда й високі витрати.', traffic: 1.32, cost: 11000 },
};
export const SUP = {
  cheap: { t: 'Дешевий постачальник', d: 'Товар дешевий, але інколи затримує поставку й трапляється брак.', price: 14, late: .25, defect: .07 },
  good: { t: 'Надійний постачальник', d: 'Дорожче, зате вчасно й без браку.', price: 19, late: .05, defect: .01 },
};
export const ORDERS = [20, 50, 100];
export const SECOND_POINT = 90000;

export const initPhys = S => ({ loc: 'home', open: 'std', sup: 'good', stock: S.I.kind === 'hardware' ? 0 : 60, incoming: 0, points: 1, last: null, lost: 0, orders: 0 });
export const phys = S => (S.s.phys ||= initPhys(S));
// своїми запасами керує шар лише для не-пристроїв: у пристроїв є власний склад у рушії
export const ownStock = S => S.I.kind !== 'hardware';
export const rentNow = S => LOC[phys(S).loc].rent * phys(S).points + OPEN[phys(S).open].cost * phys(S).points;
export const trafficNow = S => { const p = phys(S); return LOC[p.loc].traffic * OPEN[p.open].traffic * (1 + .6 * (p.points - 1)); };

/* ── дії гравця ── */
export function setLoc(S, k) { if (LOC[k]) phys(S).loc = k; }
export function setOpen(S, k) { if (OPEN[k]) phys(S).open = k; }
export function setSup(S, k) { if (SUP[k]) phys(S).sup = k; }
export function order(S, n) {
  const p = phys(S), cost = n * SUP[p.sup].price;
  if (!ownStock(S) || !ORDERS.includes(n)) return { ok: false, msg: 'Цей товар закуповується інакше.' };
  if (S.s.cash < cost) return { ok: false, msg: 'Не вистачає грошей на закупівлю.' };
  S.s.cash -= cost; p.incoming += n; p.orders++; S.log(`Замовлено ${n} шт. товару за ${money(cost)}. Приїде наступного тижня.`);
  return { ok: true, msg: `Замовлено ${n} шт.` };
}
export function openSecond(S) {
  const p = phys(S);
  if (p.points >= 2) return { ok: false, msg: 'Друга точка вже відкрита.' };
  if (S.s.cash < SECOND_POINT) return { ok: false, msg: 'Не вистачає грошей на відкриття точки.' };
  S.s.cash -= SECOND_POINT; p.points = 2; S.log('Відкрито другу точку: більше покупців, але й оренда подвоїлась.');
  return { ok: true, msg: 'Другу точку відкрито' };
}

/* ── тиждень ── */
// викликається одразу після S.endWeek(); повертає підсумок для показу
export function physicalWeek(S) {
  const s = S.s, p = phys(S), rec = s.history.at(-1); if (!rec) return null;
  const mult = trafficNow(S), rent = rentNow(S), own = ownStock(S);
  // поставка, замовлена минулого тижня: надійний приїжджає вчасно, дешевий інколи запізнюється
  let arrived = 0, late = false;
  if (own && p.incoming > 0) { if (S.r.chance(SUP[p.sup].late)) late = true; else { arrived = p.incoming; p.stock += arrived; p.incoming = 0; } }
  const baseRev = rec.rev, demand = own ? Math.max(0, Math.round(Math.max(rec.signups || 0, rec.newPaid || 0, (rec.visitors || 0) * .25) * mult)) : 0;
  let sold = demand, lost = 0, defect = 0;
  if (own) { sold = Math.min(demand, p.stock); lost = demand - sold; p.stock -= sold; defect = Math.round(sold * SUP[p.sup].defect); }
  // виручка рушія вважається при потоці ×1: коригуємо на потік і на втрачені продажі
  const wantRev = baseRev * mult, lostShare = own && demand > 0 ? lost / demand : 0, defShare = own && sold > 0 ? defect / Math.max(1, demand) : 0;
  const gain = Math.round(wantRev * (1 - lostShare - defShare) - baseRev);
  s.cash += gain - rent; rec.rev = Math.round(baseRev + gain); rec.cost = Math.round(rec.cost + rent); rec.cash = Math.round(s.cash);
  p.lost = lost; p.last = { week: s.week, mult: Math.round(mult * 100) / 100, rent, gain, arrived, late, sold, lost, defect, stock: p.stock };
  S.log(`Фізична точка: потік ×${p.last.mult}, оренда й зміни ${money(rent)}${own ? `, продано ${sold} шт., запас ${p.stock} шт.` : ''}.`);
  if (own && lost > 0) S.log(`Товару не вистачило: втрачено ${lost} покупок. Замовте більше.`);
  if (late) S.log('Поставку затримали: товар приїде пізніше.');
  if (defect > 0) S.log(`Брак: ${defect} шт. повернули покупці.`);
  return p.last;
}
