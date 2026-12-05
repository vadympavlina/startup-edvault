// Будівництво міста (фізичний формат): панель споруд, постановка кліком по карті, вплив на потік і собівартість,
// покращення й знесення, захист від поганих даних, онлайн-формат без панелі.
//   node tests/startup-build-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
const items = () => p.evaluate(() => JSON.parse(JSON.stringify(window.Startup.sim.s.phys?.build?.items || [])));
const cash = () => p.evaluate(() => window.Startup.sim.s.cash);
const traffic = () => p.evaluate(async () => (await import('/startupsim/js/physical.js')).trafficNow(window.Startup.sim));
// екранні координати центру ділянки (полотно 960 px завширшки, ізометрія 84 × 42, початок 480 × 84)
const at = async (i, j) => { const r = await p.locator('canvas.lv-city').boundingBox(), k = r.width / 960; return [r.x + (480 + (i - j) * 42) * k, r.y + (84 + (i + j) * 21 + 21) * k]; };
const best = () => p.evaluate(async () => (await import('/startupsim/js/physical.js')).bestTile(window.Startup.sim));

await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');
await p.evaluate(() => { const S = window.Startup.sim; S.s.flags.simStarted = true; S.s.flags.format = 'physical'; S.s.flags.st9 = 9; S.s.product.launched = true; S.s.cash = 400000; window.Startup.C.go('dash'); });
await p.waitForSelector('canvas.lv-city');

await step('панель будівництва висувна: кнопка «Будівництво» відкриває споруди з цінами й карту попиту', async () => {
  assert.equal(await p.locator('.bb').count(), 0, 'за замовчуванням панель сховано');
  await p.click('.lv-bld'); await p.waitForSelector('.bb');
  const n = await p.locator('.bb-i').count(); assert.ok(n >= 2, 'щонайменше щит і кав’ярня');
  assert.ok(await p.locator('.bb-i[data-k="ad"]').count());
  assert.match(await p.locator('.bb-i[data-k="ad"]').innerText(), /₴/);
  await p.click('.bb-heat'); assert.equal(await p.locator('.bb-heat').getAttribute('aria-pressed'), 'true'); await p.click('.bb-heat');
});

await step('споруду ставлять кліком по вільній ділянці; гроші списуються, потік зростає', async () => {
  const c0 = await cash(), t0 = await traffic();
  await p.click('.bb-i[data-k="ad"]'); assert.equal(await p.locator('.bb-i[data-k="ad"]').getAttribute('aria-pressed'), 'true');
  const [i, j] = await best(); const [x, y] = await at(i, j);
  await p.mouse.move(x, y); await p.waitForTimeout(150); assert.match(await p.locator('.lv-tip').innerText(), /Попит/);
  await p.mouse.click(x, y); await p.waitForTimeout(200);
  const it = await items(); assert.equal(it.length, 1); assert.equal(it[0].t, 'ad'); assert.deepEqual([it[0].i, it[0].j], [i, j]);
  assert.ok(await cash() < c0, 'гроші списано'); assert.ok(await traffic() > t0, 'потік покупців зріс');
});

await step('на дорозі, у ставку й на чужій будівлі будувати не можна', async () => {
  const c0 = await cash(); let n = (await items()).length;
  for (const [i, j] of [[5, 2], [3, 5], [8, 1], [4, 4]]) { const [x, y] = await at(i, j); await p.mouse.move(x, y); await p.mouse.click(x, y); await p.waitForTimeout(120); }
  assert.equal((await items()).length, n); assert.equal(await cash(), c0);
  const [x, y] = await at(5, 2); await p.mouse.move(x, y); await p.waitForTimeout(120); assert.match(await p.locator('.lv-tip').innerText(), /Тут не можна/);
});

await step('Esc скасовує вибір споруди; тоді клік по карті відкриває споруду', async () => {
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  assert.equal(await p.locator('.bb-i[aria-pressed="true"]').count(), 0);
  const [i, j] = (await items()).map(x => [x.i, x.j])[0]; const [x, y] = await at(i, j); await p.mouse.move(x, y - 14); await p.mouse.click(x, y - 14); await p.waitForSelector('.cb');
  assert.match(await p.locator('.cb h2').innerText(), /Рекламний щит/);
});

await step('покращення піднімає рівень і потік; знесення повертає частину грошей', async () => {
  const t0 = await traffic(), c0 = await cash();
  await p.click('.cb [data-act="bUp"]'); await p.waitForSelector('.cb');
  assert.equal((await items())[0].lvl, 2); assert.ok(await traffic() > t0); assert.ok(await cash() < c0);
  const c1 = await cash(); await p.click('.cb [data-act="bDel"]'); await p.waitForTimeout(200);
  assert.equal((await items()).length, 0); assert.ok(await cash() > c1, 'повернули частину');
});

await step('склад і цех (для товарів) змінюють поставки й собівартість', async () => {
  if (!(await p.locator('.bb-i[data-k="store"]').count())) return; // для пристроїв власного складу немає
  const u0 = await p.evaluate(async () => { const m = await import('/startupsim/js/physical.js'); return m.unitCost(window.Startup.sim, 'good'); });
  await p.click('.bb-i[data-k="work"]'); await p.click('.bb-a [data-act="bBest"]'); await p.waitForTimeout(150);
  const u1 = await p.evaluate(async () => { const m = await import('/startupsim/js/physical.js'); return m.unitCost(window.Startup.sim, 'good'); });
  assert.ok(u1 < u0, 'товар дешевшає');
  await p.click('.bb-i[data-k="store"]'); await p.click('.bb-a [data-act="bBest"]'); await p.waitForTimeout(150);
  assert.ok(await p.evaluate(async () => (await import('/startupsim/js/physical.js')).hasStore(window.Startup.sim)));
});

await step('тиждень враховує утримання споруд; зайві й пошкоджені записи відкидаються', async () => {
  const r = await p.evaluate(async () => { const m = await import('/startupsim/js/physical.js'), S = window.Startup.sim; const up = m.upkeepNow(S);
    S.s.phys.build.items.push({ id: 99, t: 'zzz', i: 1, j: 1 }, { id: 98, t: 'ad', i: 50, j: -3 }, { id: 97, t: 'ad', i: 5, j: 5 }, null, 7);
    return { up, n: m.builds(S).items.length, raw: S.s.phys.build.items.length, rent: m.rentNow(S) }; });
  assert.ok(r.up > 0); assert.equal(r.raw, r.n, 'сміття прибрано'); assert.ok(r.rent >= r.up);
});

await step('онлайн-формат без панелі будівництва', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.flags.format = 'online'; window.Startup.C.go('dash'); window.Startup.C.render(); });
  await p.waitForSelector('canvas.lv-city'); assert.equal(await p.locator('.bb').count(), 0);
});

await step('без помилок у консолі', async () => { assert.deepEqual(errors, []); });
await browser.close(); server.close();
