// Симулятор стартапу · фізичний формат бізнесу. Окремий шар над тижневим рушієм: після S.endWeek() гра дораховує те, чого немає
// в онлайні: оренду, потік людей залежно від локації й годин роботи, запас товару, якість постачальника, другу точку.
// Рушій (sim.js) не змінюється: цей шар лише коригує гроші й записує підсумок у s.phys.last та журнал. Без DOM.
// Усі витрати прив'язані до розміру бізнесу (середня виручка), тож шар однаково чесний для маленької й великої компанії.
import { money } from './sim.js';

// pct: частка від середньої виручки, min: мінімум за тиждень. Мала компанія виграє на дешевій локації, велика на потоці.
export const LOC = {
  home: { t: 'Спальний район', d: 'Менше людей, зате дешева оренда й постійні клієнти.', traffic: 1, pct: .025, min: 500 },
  center: { t: 'Центр міста', d: 'Багато людей, але дорога оренда й конкуренти поруч.', traffic: 1.12, pct: .08, min: 3000 },
  mall: { t: 'Торговий центр', d: 'Найбільший потік, але велика оренда навіть у поганий тиждень.', traffic: 1.2, pct: .14, min: 8000 },
};
// energy: скільки сил забирає в засновника за тиждень
export const OPEN = {
  std: { t: '10:00 – 20:00', d: 'Звичайний день. Витрат на людей небагато.', traffic: 1, pct: 0, min: 0, energy: 0 },
  long: { t: '08:00 – 22:00', d: 'Довше: більше покупців, дорожчі зміни й менше сил.', traffic: 1.1, pct: .02, min: 800, energy: 2 },
  full: { t: 'Цілодобово', d: 'Максимум покупців, але виснажена команда й дорогі зміни.', traffic: 1.2, pct: .06, min: 2500, energy: 7 },
};
// cost: частка виручки з одиниці товару, late: імовірність затримки, defect: частка браку
export const SUP = {
  cheap: { t: 'Дешевий постачальник', d: 'Товар дешевий, але інколи затримує поставку й трапляється брак.', cost: .28, late: .25, defect: .08 },
  good: { t: 'Надійний постачальник', d: 'Дорожче, зате вчасно й без браку.', cost: .36, late: .04, defect: .01 },
};
export const SCALE_MIN = 40000; // друга точка: мінімум грошей
export const FIRST_STOCK = 60;

export const initPhys = S => ({ loc: 'home', open: 'std', sup: 'good', stock: S.I.kind === 'hardware' ? 0 : FIRST_STOCK, incoming: 0, points: 1, last: null, lost: 0, orders: 0, scale: 0, mods: [], price: 1 });
export const phys = S => (S.s.phys ||= initPhys(S));
// своїми запасами керує шар лише для не-пристроїв: у пристроїв є власний склад у рушії
export const ownStock = S => S.I.kind !== 'hardware';
export const noticed = S => avgRev(S) >= 6000; // дрібні неприємності чіпляються лише до крамниці, яка вже щось значить
const avgRev = S => { const h = S.s.history.slice(-4); return h.length ? h.reduce((a, x) => a + x.rev, 0) / h.length : 0; };
const cost = (S, o, pts) => Math.round(Math.max(o.min, o.pct * avgRev(S)) * pts);
export const rentNow = S => { const p = phys(S); return cost(S, LOC[p.loc], p.points) + cost(S, OPEN[p.open], p.points); };
// тимчасові умови (ремонт дороги, свято): { traffic: множник, until: тиждень, t: назва }
export const mods = S => (phys(S).mods || []).filter(m => m.until >= S.s.week);
export const addMod = (S, m) => { const p = phys(S); p.mods = [...mods(S), m]; };
export const modTraffic = S => mods(S).reduce((a, m) => a * (m.traffic || 1), 1);
export const trafficNow = S => { const p = phys(S); return LOC[p.loc].traffic * OPEN[p.open].traffic * (1 + .6 * (p.points - 1)) * modTraffic(S); };
// суми подій прив'язані до розміру бізнесу: ремонт каси не має коштувати однаково маленькій і великій крамниці
export const sc = (S, n) => Math.max(500, Math.round(n * Math.min(3, Math.max(.2, avgRev(S) / 30000)) / 100) * 100);
export const secondCost = S => Math.max(SCALE_MIN, Math.round(avgRev(S) * 5));
// одиниця товару = певна кількість покупок: так склад має зрозумілі числа (десятки), хоч би скільки було клієнтів
const demandRaw = (S, rec) => Math.max(rec.signups || 0, rec.newPaid || 0, (rec.visitors || 0) * .25);
export const unitCost = (S, supId) => { const p = phys(S), u = p.last && p.last.sold > 0 ? avgRev(S) / Math.max(1, p.last.sold + p.last.lost) : 60; return Math.max(5, Math.round(u * SUP[supId].cost * (p.price || 1))); };
// розміри партій: приблизно тиждень, два й чотири тижні продажів
export const orderSizes = S => { const p = phys(S), w = Math.max(20, Math.round(((p.last?.sold || 0) + (p.last?.lost || 0)) / 10) * 10 || 50); return [w, w * 2, w * 4]; };

/* ── дії гравця ── */
export function setLoc(S, k) { if (LOC[k]) phys(S).loc = k; }
export function setOpen(S, k) { if (OPEN[k]) phys(S).open = k; }
export function setSup(S, k) { if (SUP[k]) phys(S).sup = k; }
export function order(S, n) {
  const p = phys(S), c = n * unitCost(S, p.sup);
  if (!ownStock(S) || !orderSizes(S).includes(n)) return { ok: false, msg: 'Цей товар закуповується інакше.' };
  if (S.s.cash < c) return { ok: false, msg: 'Не вистачає грошей на закупівлю.' };
  S.s.cash -= c; p.incoming += n; p.orders++; S.log(`Замовлено ${n} шт. товару за ${money(c)}. Приїде наступного тижня.`);
  return { ok: true, msg: `Замовлено ${n} шт.` };
}
export function openSecond(S) {
  const p = phys(S), c = secondCost(S);
  if (p.points >= 2) return { ok: false, msg: 'Друга точка вже відкрита.' };
  if (S.s.cash < c) return { ok: false, msg: 'Не вистачає грошей на відкриття точки.' };
  S.s.cash -= c; p.points = 2; S.log('Відкрито другу точку: більше покупців, але й оренда подвоїлась.');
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
  const raw = demandRaw(S, rec) * mult;
  if (own && !p.scale && raw > 0) p.scale = Math.max(1, Math.ceil(raw / FIRST_STOCK)); // перший тиждень продажів ≈ запас на старті
  const demand = own && p.scale ? Math.round(raw / p.scale) : 0;
  let sold = demand, lost = 0, defect = 0;
  if (own) { sold = Math.min(demand, p.stock); lost = demand - sold; p.stock -= sold; defect = Math.round(sold * SUP[p.sup].defect); }
  const baseRev = rec.rev, lostShare = own && demand > 0 ? lost / demand : 0, defShare = own && demand > 0 ? defect / demand : 0;
  const gain = Math.round(baseRev * mult * (1 - lostShare - defShare) - baseRev);
  s.cash += gain - rent; rec.rev = Math.round(baseRev + gain); rec.cost = Math.round(rec.cost + rent); rec.cash = Math.round(s.cash);
  // втома: довгі години й дві точки забирають сили засновника
  const tire = OPEN[p.open].energy + (p.points > 1 ? 3 : 0); if (tire) s.founder.energy = Math.max(0, s.founder.energy - tire);
  p.lost = lost; p.last = { week: s.week, mult: Math.round(mult * 100) / 100, rent, gain, arrived, late, sold, lost, defect, stock: p.stock };
  S.log(`Фізична точка: потік ×${p.last.mult}, оренда й зміни ${money(rent)}${own ? `, продано ${sold} шт., запас ${p.stock} шт.` : ''}.`);
  if (own && lost > 0) S.log(`Товару не вистачило: втрачено ${lost} покупок. Замовте більше.`);
  if (late) S.log('Поставку затримали: товар приїде пізніше.');
  if (defect > 0) S.log(`Брак: ${defect} шт. повернули покупці.`);
  return p.last;
}
