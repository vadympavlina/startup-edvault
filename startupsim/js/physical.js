// Симулятор стартапу · фізичний формат бізнесу. Окремий шар над тижневим рушієм: після S.endWeek() гра дораховує те, чого немає
// в онлайні: оренду, потік людей залежно від локації й годин роботи, запас товару, якість постачальника, другу точку.
// Рушій (sim.js) не змінюється: цей шар лише коригує гроші й записує підсумок у s.phys.last та журнал. Без DOM.
// Усі витрати прив'язані до розміру бізнесу (середня виручка), тож шар однаково чесний для маленької й великої компанії.
import { money, PILOT_WEEKS } from './sim.js';

// pct: частка від середньої виручки, min: мінімум за тиждень. Мала компанія виграє на дешевій локації, велика на потоці.
export const LOC = {
  home: { t: 'Спальний район', d: 'Менше людей, зате дешева оренда й постійні клієнти.', traffic: 1, pct: .02, min: 400 },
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
  cheap: { t: 'Дешевий постачальник', d: 'Товар дешевий, але інколи затримує поставку й трапляється брак.', cost: .25, late: .20, defect: .08 },
  good: { t: 'Надійний постачальник', d: 'Дорожче, зате вчасно й без браку.', cost: .32, late: .03, defect: .01 },
};
export const SCALE_MIN = 40000; // друга точка: мінімум грошей
export const FIRST_STOCK = 60;

export const initPhys = S => ({ loc: 'home', open: 'std', sup: 'good', stock: S.I.kind === 'hardware' ? 0 : FIRST_STOCK, incoming: 0, points: 1, last: null, lost: 0, orders: 0, scale: 0, mods: [], price: 1 });
export const phys = S => (S.s.phys ||= initPhys(S));
// своїми запасами керує шар лише для не-пристроїв: у пристроїв є власний склад у рушії
export const ownStock = S => S.I.kind !== 'hardware';
export const noticed = S => avgRev(S) >= 6000; // дрібні неприємності чіпляються лише до крамниці, яка вже щось значить
const avgRev = S => { const h = S.s.history.slice(-4); return h.length ? h.reduce((a, x) => a + x.rev, 0) / h.length : 0; };
export const siteCost = (S, o, pts) => Math.round(Math.max(o.min, o.pct * avgRev(S)) + o.min * (pts - 1));
export const rentNow = (S, pts = phys(S).points) => { const p = phys(S); return siteCost(S, LOC[p.loc], pts) + siteCost(S, OPEN[p.open], pts) + upkeepNow(S); };
// тимчасові умови (ремонт дороги, свято): { traffic: множник, until: тиждень, t: назва }
export const mods = S => (phys(S).mods || []).filter(m => m.until >= S.s.week);
export const addMod = (S, m) => { const p = phys(S); p.mods = [...mods(S), m]; };
export const modTraffic = S => mods(S).reduce((a, m) => a * (m.traffic || 1), 1);
export const trafficNow = S => { const p = phys(S); return LOC[p.loc].traffic * OPEN[p.open].traffic * (1 + .6 * (p.points - 1)) * modTraffic(S) * trafficBoost(S); };
// суми подій прив'язані до розміру бізнесу: ремонт каси не має коштувати однаково маленькій і великій крамниці
export const sc = (S, n) => Math.max(500, Math.round(n * Math.min(3, Math.max(.2, avgRev(S) / 30000)) / 100) * 100);
// Філії замінюють фонові будинки в порядку відкриття. У файлі достатньо кількості.
export const SHOP_SITES = [[3,9], [9,3], [9,6], [0,6], [2,1]];
export const MAX_SHOPS = SHOP_SITES.length + 1;
export const secondCost = S => Math.max(SCALE_MIN, Math.round(avgRev(S) * 2 / phys(S).points));
export const extraRent = S => rentNow(S, phys(S).points + 1) - rentNow(S);
export function canExpand(S) {
  const s = S.s, p = phys(S), recent = s.history.slice(-4);
  if (s.over || !s.product.launched || p.points >= MAX_SHOPS || p.lost || s.week < (s.flags.pilotStart ?? 0) + PILOT_WEEKS) return false;
  if (s.week - (p.openedAt ?? -4) < 4 || recent.length < 4) return false;
  const costs = recent.reduce((sum,w) => sum + w.cost, 0);
  return recent.every(w => !w.grant) && avgRev(S) > costs / 4 + extraRent(S)
    && s.cash >= secondCost(S) + costs / 2 + 2 * extraRent(S);
}
// одиниця товару = певна кількість покупок: так склад має зрозумілі числа (десятки), хоч би скільки було клієнтів
const demandRaw = (S, rec) => Math.max(rec.signups || 0, rec.newPaid || 0, (rec.visitors || 0) * .25);
export const unitCost = (S, supId) => { const p = phys(S), u = p.last && p.last.sold > 0 ? avgRev(S) / Math.max(1, p.last.sold + p.last.lost) : 60; return Math.max(5, Math.round(u * SUP[supId].cost * (p.price || 1) * (1 - workCut(S)))); };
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
  S.s.cash -= c; S.s.ledgerExtra = (S.s.ledgerExtra || 0) + c; p.incoming += n; p.orders++; S.log(`Замовлено ${n} шт. товару за ${money(c)}. Приїде наступного тижня.`);
  return { ok: true, msg: `Замовлено ${n} шт.` };
}
export function openSecond(S) {
  const p = phys(S), c = secondCost(S);
  if (S.s.over || p.points >= MAX_SHOPS) return { ok: false, msg: 'Немає вільних місць для магазинів.' };
  if (S.s.cash < c) return { ok: false, msg: 'Не вистачає грошей на відкриття точки.' };
  S.s.cash -= c; p.points++; p.openedAt = S.s.week;
  (p.openWeeks ||= {})[p.points] = S.s.week;
  const msg = 'Магазин №' + p.points + ' відкрито на карті';
  S.log(msg + '. Вкладено ' + money(c) + '.');
  return { ok: true, msg };
}

// Метод найбільших остач зберігає точні суми навіть для однієї покупки або гривні.
function distribute(total, weights) {
  const sum = weights.reduce((a,b) => a+b, 0);
  const parts = weights.map(w => total * w / sum);
  const counts = parts.map(Math.floor);
  const order = parts.map((v,i) => i).sort((a,b) => (parts[b]-counts[b]) - (parts[a]-counts[a]));
  const left = total - counts.reduce((a,b) => a+b, 0);
  for (const i of order.slice(0,left)) counts[i]++;
  return counts;
}

// Використовуємо закритий тиждень з оплатою демонстрації й податком, без гранту.
export function shopResults(rec) {
  if (!Number.isInteger(rec?.shopCount) || rec.shopCount < 1 || rec.shopCount > MAX_SHOPS) return [];
  const sites = [[4,4], ...SHOP_SITES].slice(0,rec.shopCount);
  // Ближчі житлові будинки дають більше замовлень. Філія додає 60% базового потоку.
  const demand = sites.map(([i,j],index) => (index ? .6 : 1) * MAP.HOUSES.reduce((sum,[x,y]) =>
    sites.some(([a,b]) => a === x && b === y) ? sum : sum + 1/(1+Math.abs(x-i)+Math.abs(y-j)), 0));
  const units = rec.shopSales ?? rec.units;
  const buyers = rec.shopBuyers ?? units;
  const orders = distribute(buyers, demand);
  const missed = distribute(rec.shopMissed, demand);
  const extra = units > buyers ? distribute(units-buyers, orders) : orders.map(() => 0);
  const sales = orders.map((n,i) => n+extra[i]);
  const equal = sites.map(() => 1);
  const demo = distribute(rec.pilotFee || 0, equal);
  const income = distribute(rec.rev - (rec.pilotFee || 0), units ? sales : demand);
  const cost = distribute(rec.cost, equal);
  return sites.map((_,i) => ({
    clients:orders[i]+missed[i], missed:missed[i], sales:sales[i], demo:demo[i],
    revenue:income[i]+demo[i], cost:cost[i], profit:income[i]+demo[i]-cost[i]
  }));
}

/* ── тиждень ── */
// викликається одразу після S.endWeek(); повертає підсумок для показу
export function physicalWeek(S) {
  const s = S.s, p = phys(S), rec = s.history.at(-1); if (!rec) return null;
  const mult = trafficNow(S), rent = rentNow(S), own = ownStock(S);
  // поставка, замовлена минулого тижня: надійний приїжджає вчасно, дешевий інколи запізнюється
  let arrived = 0, late = false;
  if (own && p.incoming > 0) { if (!hasStore(S) && S.r.chance(SUP[p.sup].late)) late = true; else { arrived = p.incoming; p.stock += arrived; p.incoming = 0; } }
  const raw = demandRaw(S, rec) * mult;
  if (own && !p.scale && raw > 0) p.scale = Math.max(1, Math.ceil(raw / FIRST_STOCK)); // перший тиждень продажів ≈ запас на старті
  const demand = own && p.scale ? Math.round(raw / p.scale) : 0;
  let sold = demand, lost = 0, defect = 0;
  if (own) { sold = Math.min(demand, p.stock); lost = demand - sold; p.stock -= sold; defect = Math.round(sold * SUP[p.sup].defect); }
  // Постійні покупці повертаються по товар. Рахуємо лише видані зі складу покупки.
  let repeatSales = 0, repeatRevenue = 0, repeatTax = 0;
  if (own && s.flags.pilotStart != null && rec.week >= s.flags.pilotStart + PILOT_WEEKS
      && s.company.form !== 'none' && S.hasFlag('pay') && S.modelOf(s.target) !== 'free'
      && s.price[s.target] > 0 && p.stock > 0 && (!S.seg().b2b || S.reqOk(s.target))) {
    const previous = s.history.slice(-9, -1);
    const buyers = previous.reduce((n, w) => n + (w.rev > (w.pilotFee || 0) ? (w.shopSales || 0) : 0), 0);
    const orders = S.r.binom(buyers, Math.min(.18, .14 * S.priceF(s.target) * (.6 + S.appeal(s.target))));
    repeatSales = Math.min(p.stock, orders);
    p.stock -= repeatSales;
    repeatRevenue = Math.round(repeatSales * s.price[s.target] * S.promoPrice() * (1 - S.payFee(s.target)));
    repeatTax = Math.round(repeatRevenue * (s.company.form === 'fop' ? .05 : .18));
  }
  if (own) rec.shopSales = sold - defect + repeatSales;
  // Фіксуємо склад мережі до відкриттів наступного тижня.
  rec.shopCount = p.points;
  rec.shopMissed = own ? lost + defect : Object.values(rec.seg).reduce((n,x) => n + x.lostStock, 0);
  if (repeatSales) S.log('Повторні покупки в магазині: ' + repeatSales + ' на ' + money(repeatRevenue) + '.');
  const baseRev = rec.rev, lostShare = own && demand > 0 ? lost / demand : 0, defShare = own && demand > 0 ? defect / demand : 0;
  const gain = Math.round(baseRev * mult * (1 - lostShare - defShare) - baseRev);
  s.cash += gain - rent + repeatRevenue - repeatTax; rec.rev = Math.round(baseRev + gain + repeatRevenue); rec.cost = Math.round(rec.cost + rent + repeatTax); rec.cash = Math.round(s.cash);
  // втома: довгі години й кілька точок забирають сили засновника
  const tire = OPEN[p.open].energy + (p.points > 1 ? 3 : 0); if (tire) s.founder.energy = Math.max(0, s.founder.energy - tire);
  p.lost = lost; p.last = { week: s.week, mult: Math.round(mult * 100) / 100, rent, gain, arrived, late, sold: sold + repeatSales, repeatSales, lost, defect, stock: p.stock, upkeep: upkeepNow(S), boost: Math.round(trafficBoost(S) * 100) / 100 };
  S.log(`Фізична точка: потік ×${p.last.mult}, оренда й зміни ${money(rent)}${own ? `, продано ${sold} шт., запас ${p.stock} шт.` : ''}${builds(S).items.length ? `. Будівлі міста: потік ×${p.last.boost}, утримання ${money(p.last.upkeep)}` : ''}.`);
  if (own && lost > 0) S.log(`Товару не вистачило: втрачено ${lost} покупок. Замовте більше.`);
  if (late) S.log('Поставку затримали: товар приїде пізніше.');
  if (defect > 0) S.log(`Брак: ${defect} шт. повернули покупці.`);
  return p.last;
}

/* ── будівництво міста: свої споруди на карті ── */
// Карта міста (10 × 10). Малює її city.js, а правила (де можна будувати, що дає споруда) живуть тут, без DOM.
export const MAP = {
  N: 10,
  HOUSES: [[0, 1], [2, 1], [3, 2], [8, 4], [9, 3], [3, 8], [3, 9], [8, 8], [9, 6], [0, 6]],
  POND: ['8,1', '8,2', '9,1', '9,2'],
  LAMPS: [[3, 4], [6, 4], [4, 6], [6, 6], [1, 4], [8, 6], [4, 2], [6, 8]],
  FIXED: ['1,3', '4,4', '2,6', '7,3', '6,7', '8,7', '1,8'], // будівлі компанії (офіс, магазин, виробництво, склад, реклама, доставка, конкурент)
};
export const isRoad = (i, j) => i === 5 || j === 5;
// base: ціна для середнього бізнесу (далі масштабується), gain: приріст потоку покупців, up: утримання за тиждень (частка ціни)
export const BUILD = {
  ad: { t: 'Рекламний щит', d: 'Привертає покупців. Краще працює біля будинків і доріг.', base: 8000, gain: .07, need: '' },
  cafe: { t: 'Кав’ярня', d: 'Люди заходять на каву, а потім до вас. Теж додає потік.', base: 10000, gain: .05, need: '' },
  store: { t: 'Склад', d: 'Запас під рукою: поставки більше не затримуються.', base: 12000, gain: 0, need: 'own' },
  work: { t: 'Цех', d: 'Власний цех здешевлює товар приблизно на 10% за рівень.', base: 18000, gain: 0, need: 'own' },
};
export const MAX_LVL = 3, UPKEEP = .04, REFUND = .5;
export const buildTypes = S => Object.keys(BUILD).filter(k => BUILD[k].need !== 'own' || ownStock(S));
export const buildCost = (S, k) => sc(S, BUILD[k].base);
export const upCost = (S, x) => Math.round(buildCost(S, x.t) * .7 * x.lvl / 100) * 100;
export function demandAt(i, j) { // скільки покупців проходить повз ділянку: будинки поруч і дороги
  let v = 0; for (const [a, b] of MAP.HOUSES) v += 1.5 / (1 + Math.abs(a - i) + Math.abs(b - j));
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isRoad(i + dx, j + dy)) v += .12;
  return Math.max(0, Math.min(1, v / 1.7));
}
const blocked = (i, j) => !Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= MAP.N || j >= MAP.N || isRoad(i, j) || MAP.HOUSES.some(h => h[0] === i && h[1] === j) || MAP.POND.includes(i + ',' + j) || MAP.FIXED.includes(i + ',' + j) || MAP.LAMPS.some(l => l[0] === i && l[1] === j);
// список споруд із перевіркою: збереження з чужими даними не ламає гру
export function builds(S) {
  const p = phys(S), seen = new Set();
  if (!p.build || typeof p.build !== 'object' || !Array.isArray(p.build.items)) p.build = { items: [], seq: 0 };
  p.build.items = p.build.items.filter(x => x && BUILD[x.t] && !blocked(x.i, x.j) && !seen.has(x.i + ',' + x.j) && seen.add(x.i + ',' + x.j));
  for (const x of p.build.items) x.lvl = Math.max(1, Math.min(MAX_LVL, Math.round(+x.lvl) || 1));
  return p.build;
}
export const builtAt = (S, i, j) => builds(S).items.find(x => x.i === i && x.j === j);
export const hasStore = S => builds(S).items.some(x => x.t === 'store');
export const workCut = S => Math.min(.3, builds(S).items.filter(x => x.t === 'work').reduce((a, x) => a + .1 * x.lvl, 0));
export const trafficBoost = S => 1 + Math.min(.35, builds(S).items.reduce((a, x) => a + (BUILD[x.t].gain ? BUILD[x.t].gain * (.5 + demandAt(x.i, x.j)) * x.lvl : 0), 0));
export const upkeepNow = S => builds(S).items.reduce((a, x) => a + Math.round(buildCost(S, x.t) * UPKEEP * x.lvl), 0);
// Зберігаємо споруди зі старих файлів, переносячи офіс на запасну ділянку.
export function rivalSites(S) {
  const occupied = (i,j) => S.s.flags.format === 'physical' && Array.isArray(S.s.phys?.build?.items) && S.s.phys.build.items.some(x => x?.i===i && x.j===j);
  return [[1,8], occupied(7,0) ? [8,4] : [7,0], occupied(3,0) ? [0,1] : [3,0], occupied(0,4) ? [8,8] : [0,4]].slice(0,S.rivalCount);
}
export const tileWhy = (S, i, j) => blocked(i, j) || rivalSites(S).some(([a,b])=>a===i && b===j) ? (isRoad(i, j) ? 'Тут дорога.' : MAP.POND.includes(i + ',' + j) ? 'Тут ставок.' : 'Ця ділянка зайнята.') : builtAt(S, i, j) ? 'Тут уже стоїть споруда.' : '';
export function buildAt(S, k, i, j) {
  if (!BUILD[k] || !buildTypes(S).includes(k)) return { ok: false, msg: 'Цього тут не збудувати.' };
  const why = tileWhy(S, i, j); if (why) return { ok: false, msg: why };
  const c = buildCost(S, k); if (S.s.cash < c) return { ok: false, msg: 'Не вистачає грошей на будівництво.' };
  const b = builds(S); S.s.cash -= c; b.seq++; b.items.push({ id: b.seq, t: k, i, j, lvl: 1, paid: c });
  S.log(`Збудовано: ${BUILD[k].t} за ${money(c)}.`);
  return { ok: true, msg: `Збудовано: ${BUILD[k].t}` };
}
export function upgradeBuild(S, id) {
  const x = builds(S).items.find(y => y.id === id); if (!x) return { ok: false, msg: 'Споруду не знайдено.' };
  if (x.lvl >= MAX_LVL) return { ok: false, msg: 'Це найвищий рівень.' };
  const c = upCost(S, x); if (S.s.cash < c) return { ok: false, msg: 'Не вистачає грошей.' };
  S.s.cash -= c; x.lvl++; x.paid = (x.paid || 0) + c; S.log(`Покращено: ${BUILD[x.t].t}, рівень ${x.lvl}.`);
  return { ok: true, msg: `${BUILD[x.t].t}: рівень ${x.lvl}` };
}
export function demolishBuild(S, id) {
  const b = builds(S), x = b.items.find(y => y.id === id); if (!x) return { ok: false, msg: 'Споруду не знайдено.' };
  const back = Math.round((x.paid || buildCost(S, x.t)) * REFUND); b.items = b.items.filter(y => y !== x); S.s.cash += back;
  S.log(`Знесено: ${BUILD[x.t].t}. Повернуто ${money(back)}.`);
  return { ok: true, msg: `Знесено, повернуто ${money(back)}` };
}
// скільки споруда дає: для підказок
export function buildInfo(S, x) {
  const T = BUILD[x.t]; if (T.gain) return `Потік +${Math.round(T.gain * (.5 + demandAt(x.i, x.j)) * x.lvl * 100)}% (попит тут ${Math.round(demandAt(x.i, x.j) * 100)}%)`;
  return x.t === 'store' ? 'Поставки без затримок' : `Товар дешевший на ${Math.round(.1 * x.lvl * 100)}%`;
}
// найкраща вільна ділянка за попитом: щоб будувати й без миші
export function bestTile(S) {
  let best = null, bv = -1;
  for (let i = 0; i < MAP.N; i++) for (let j = 0; j < MAP.N; j++) if (!tileWhy(S, i, j)) { const v = demandAt(i, j) - (Math.abs(i - 5) + Math.abs(j - 5)) * 1e-4; if (v > bv) { bv = v; best = [i, j]; } }
  return best;
}
