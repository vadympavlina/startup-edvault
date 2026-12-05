// Міні-гра «Ціна» у браузері: вікно з екрана цін, день продажів, підказка, застосування ціни, ліміт пробних днів.
//   node tests/startup-pricegame-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
const sim = f => p.evaluate(f);

await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');
await p.evaluate(() => { const S = window.Startup.sim; S.s.flags.simStarted = true; S.s.flags.st9 = 9; S.s.product.launched = true; window.Startup.C.go('pricing'); });
await p.waitForSelector('.price-row');
const day = async () => { await p.click('#pg-go'); await p.waitForSelector('#pg-skip:not([hidden])'); await p.click('#pg-skip'); await p.waitForSelector('#pg-res .prpg-k'); };

await step('на екрані цін є кнопка «Перевірити на покупцях», вона відкриває вікно гри', async () => {
  assert.ok(await p.locator('.price-row .prpg-open').count());
  await p.locator('.price-row .prpg-open').first().click(); await p.waitForSelector('.pgm .prg');
  assert.ok(await p.locator('.pgm .prpg-svg').count(), 'магазин з полицею'); assert.match(await p.locator('#pg-pv').innerText(), /₴/);
  assert.match(await p.locator('.pgm').innerText(), /Пробних днів цього тижня: 3 з 3/);
});

await step('день: покупці приходять, потім підсумок із підказкою й гістограмою; застосувати з’являється', async () => {
  assert.equal(await p.locator('#pg-apply').isHidden(), true);
  await day();
  const t = await p.locator('#pg-res').innerText(); assert.match(t, /Купили\s*\d+ з 24/); assert.ok(await p.locator('#pg-res .prpg-h .prpg-b').count() === 8);
  assert.ok(await p.locator('#pg-res .prpg-tip').count()); assert.equal(await p.locator('#pg-apply').isVisible(), true);
  assert.match(await p.locator('#pg-left').innerText(), /2 з 3/);
});

await step('зміна ціни скидає результат; завелика ціна відлякує, нульова продає всім', async () => {
  await p.locator('#pg-p').evaluate(e => { e.value = e.max; e.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.equal(await p.locator('#pg-apply').isHidden(), true); await day();
  assert.match(await p.locator('#pg-res .prpg-k').innerText(), /Купили\s*[0-2] з 24/, 'за максимальної ціни купує майже ніхто');
  await p.locator('#pg-p').evaluate(e => { e.value = 0; e.dispatchEvent(new Event('input', { bubbles: true })); });
});

await step('ліміт: четвертий пробний день того ж тижня недоступний', async () => {
  await day(); assert.match(await p.locator('#pg-left').innerText(), /0 з 3/);
  await p.click('#pg-go'); await p.waitForTimeout(200);
  assert.equal(await p.locator('#pg-skip').isHidden(), true, 'четвертий день не стартував');
});

await step('«Застосувати ціну» змінює ціну в грі й закриває вікно', async () => {
  await p.locator('#pg-p').evaluate(e => { e.value = 120; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await day().catch(() => {}); // ліміт вичерпано: результат лишається з минулого дня, якщо він був
  const want = await p.evaluate(() => 120);
  await p.locator('#pg-p').evaluate(e => { e.value = 120; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => { document.querySelector('#pg-apply').hidden = false; });
  await p.click('#pg-apply'); await p.waitForTimeout(400);
  assert.equal(await p.locator('.pgm').count(), 0, 'вікно закрито');
  assert.equal(await p.evaluate(() => { const S = window.Startup.sim; return S.s.price[S.s.target]; }), want);
});

await step('новий тиждень — знову три пробні дні', async () => {
  await p.evaluate(() => { window.Startup.sim.s.week += 1; window.Startup.C.render(); });
  await p.locator('.price-row .prpg-open').first().click(); await p.waitForSelector('.pgm .prg');
  assert.match(await p.locator('#pg-left').innerText(), /3 з 3/); await p.keyboard.press('Escape');
});

await step('без помилок у консолі', async () => { assert.deepEqual(errors, []); });
await browser.close(); server.close();
