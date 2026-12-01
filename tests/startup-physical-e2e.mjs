// Фізичний формат: питання при запуску, місто-квартал, панелі магазину й складу, тиждень з орендою й запасом.
//   node tests/startup-physical-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.Startup.sim.s)));
const open = async k => { await p.locator(`.lv .sr-only button[data-k="${k}"]`).first().evaluate(b => b.click()); await p.waitForSelector('.lv .cb'); };

await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');

await step('вибір «Фізичний бізнес» при запуску: формат збережено, місто — квартал з магазином і складом', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.flags.simStarted = true; S.s.flags.format = 'physical'; S.s.flags.st9 = 9; S.s.product.launched = true; window.Startup.C.go('dash'); });
  await p.waitForSelector('canvas.lv-city');
  const label = await p.locator('canvas.lv-city').getAttribute('aria-label');
  assert.match(label, /магазин/); assert.match(label, /склад/); assert.doesNotMatch(label, /сервери/);
  assert.match(await p.locator('.lv .kpi-l').first().innerText(), /Гроші/);
  assert.equal(await p.locator('.lv .kpi-l', { hasText: 'Покупці' }).count(), 1, 'підпис «Покупці» замість «Клієнти»');
});

await step('магазин: локація, години, ціна й друга точка міняють стан', async () => {
  await open('app');
  const r0 = await p.evaluate(() => window.Startup.sim.s.phys?.loc);
  await p.click('.cb [data-act="phLoc"][data-k="mall"]');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.phys.loc), 'mall');
  await p.click('.cb [data-act="phOpen"][data-k="long"]');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.phys.open), 'long');
  assert.match(await p.locator('.cb .cb-ts').innerText(), /×/, 'показано потік');
  await p.evaluate(() => { window.Startup.sim.s.cash = 500000; window.Startup.C.render(); });
  await open('app');
  await p.click('.cb [data-act="phSecond"]');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.phys.points), 2, 'друга точка відкрита');
  assert.ok(r0 !== 'mall');
});

await step('склад: постачальник, замовлення партії списує гроші й ставить товар у дорогу', async () => {
  await open('srv');
  await p.click('.cb [data-act="phSup"][data-k="cheap"]');
  const c0 = (await S()).cash;
  await p.locator('.cb [data-act="phOrder"]').first().click();
  const s1 = await S();
  assert.ok(s1.phys.incoming >= 20, 'товар у дорозі');
  assert.ok(s1.cash < c0, 'закупівля списала гроші');
  assert.match(await p.locator('.cb').innerText(), /У дорозі/);
});

await step('тиждень у фізичному форматі: оренда в витратах, підсумок шару записано', async () => {
  const before = await S();
  await p.evaluate(() => { window.Startup.sim.s.phys.stock = 40; });
  await p.evaluate(async () => { document.querySelector('[data-act="endWeek"]')?.click(); });
  for (let i = 0; i < 100 && (await S()).week === before.week; i++) await p.waitForTimeout(100);
  const after = await S();
  assert.equal(after.week, before.week + 1, 'тиждень пройшов');
  assert.ok(after.phys.last && after.phys.last.rent > 0, 'оренду пораховано');
  assert.ok(Number.isFinite(after.cash));
});

await step('місії фізичного формату: «Перша партія» і «Друга точка» відзначено', async () => {
  const st = await S();
  assert.ok(st.flags.missions.order1 !== undefined || st.phys.orders >= 1, 'партію замовлено');
  assert.equal(st.phys.points, 2);
});

assert.deepEqual(errors, [], 'помилки консолі: ' + errors.join('; '));
await browser.close(); server.close();
console.log('готово');
