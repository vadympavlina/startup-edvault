// Баланс фізичного формату: той самий розважливий бот, що й в онлайні, але з розумінням складу (замовляє, коли запас малий).
// Порівнюємо: онлайн, фізичний «розважливий», фізичний «без закупівель» і «жадібний» (дорога локація, довгі години, друга точка одразу).
// npm run audit:balance-physical (код виходу 1, якщо фізичний формат надто легкий чи надто важкий порівняно з онлайном)
const R = new URL('../../startupsim/js/', import.meta.url).href;
const { newGame, WEEKS } = await import(R + 'sim.js'); const bots = await import(R + 'bots.js'); const P = await import(R + 'physical.js');
const ideas = ['homework', 'plant', 'english', 'booking'], SEEDS = 20;
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };
const policies = {
  'онлайн': null,
  'фізичний: розважливий': S => { const p = P.phys(S); if (P.ownStock(S) && p.stock + p.incoming < 40) { for (const n of [P.orderSizes(S)[1], P.orderSizes(S)[0]]) if (P.order(S, n).ok) break; } },
  'фізичний: без закупівель': S => {},
  'фізичний: жадібний': S => { P.setLoc(S, 'mall'); P.setOpen(S, 'full'); if (S.s.week >= 2) P.openSecond(S); const p = P.phys(S); if (P.ownStock(S) && p.stock + p.incoming < 40) P.order(S, P.orderSizes(S)[1]); },
};
const run = (idea, seed, pol) => {
  const S = newGame({ idea, founder: 'Т', company: 'Т', seed }); if (pol) S.s.flags.format = 'physical';
  for (let w = 0; w < WEEKS + 2 && !S.s.over; w++) { if (pol) pol(S); bots.smartWeek(S); if (pol && !S.s.over) P.physicalWeek(S); }
  const h = S.s.history.slice(-8); return { over: S.s.over?.kind || '', cash: S.s.cash, rev: h.length ? h.reduce((a, x) => a + x.rev, 0) / h.length : 0 };
};
const rows = [], by = {};
for (const [name, pol] of Object.entries(policies)) for (const idea of ideas) {
  const rs = []; for (let seed = 1; seed <= SEEDS; seed++) rs.push(run(idea, seed, pol));
  const crash = rs.filter(r => r.over === 'bankrupt').length, sold = rs.filter(r => r.over === 'sold').length;
  by[name + idea] = { crash, cash: med(rs.map(r => r.cash)) };
  rows.push({ політика: name, ідея: idea, крах: crash, продано: sold, 'гроші мед.': Math.round(med(rs.map(r => r.cash))), 'виручка/тиж. мед.': Math.round(med(rs.map(r => r.rev))) });
}
console.table(rows);
const problems = [];
for (const idea of ideas) {
  const on = by['онлайн' + idea], sm = by['фізичний: розважливий' + idea], no = by['фізичний: без закупівель' + idea], gr = by['фізичний: жадібний' + idea];
  if (sm.crash > on.crash + SEEDS * .3) problems.push(`${idea}: фізичний розважливий банкрутує помітно частіше за онлайн (${sm.crash} проти ${on.crash})`);
  if (P.ownStock(newGame({ idea, seed: 1 })) && no.cash > sm.cash) problems.push(`${idea}: без закупівель вигідніше, ніж із ними (склад нічого не вирішує)`);
  if (P.ownStock(newGame({ idea, seed: 1 })) && gr.crash < sm.crash) problems.push(`${idea}: жадібна стратегія безпечніша за розважливу (масштабування без ризику)`);
}
console.log(problems.length ? 'БАЛАНС ФІЗИЧНОГО: ' + problems.join('\n  ') : 'баланс фізичного формату в межах');
if (problems.length) process.exitCode = 1;
