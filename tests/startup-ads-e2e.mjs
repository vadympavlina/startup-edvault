// Екран реклами: картки каналів, прогноз відвідувачів, живе оновлення без перемальовування, кільце бюджету.
//   node tests/startup-ads-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
const mkt = () => p.evaluate(() => JSON.parse(JSON.stringify(window.Startup.sim.s.mkt)));
const num = async sel => +(await p.locator(sel).first().innerText()).replace(/\D/g, '');

await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');
await p.evaluate(() => { const S = window.Startup.sim; S.s.flags.simStarted = true; S.s.flags.st9 = 9; S.s.product.launched = true; window.Startup.C.go('marketing'); });
await p.waitForSelector('.adc');

await step('канали показано картками з оцінкою для аудиторії, смужкою й прогнозом', async () => {
  assert.ok(await p.locator('.adc').count() >= 6, 'канали й сарафанне радіо');
  for (const k of ['ads', 'bloggers', 'social', 'seo', 'events', 'referral', 'wom']) assert.ok(await p.locator(`.adc[data-k="${k}"]`).count(), k);
  assert.match(await p.locator('.adc[data-k="ads"]').innerText(), /добре|дуже добре|так собі|майже не працює/);
  assert.equal(await p.locator('.adv-chip').count(), 3, 'підсумок: платна реклама, відвідувачі, вартість клієнта');
  assert.ok(await p.locator('#ad-donut svg').count(), 'кільце розподілу');
});

await step('повзунок бюджету оновлює прогноз, підсумок і кільце, а фокус лишається на повзунку', async () => {
  const before = await num('[data-out="est-ads"]'), r0 = await num('[data-out="ad-reach"]');
  assert.equal(before, 0, 'без бюджету прогноз нульовий');
  await p.locator('input[data-k="ads"]').focus(); for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
  assert.ok((await mkt()).ads > 0);
  assert.ok(await num('[data-out="est-ads"]') > 0, 'прогноз зріс'); assert.ok(await num('[data-out="ad-reach"]') > r0, 'сума зросла');
  assert.match(await p.locator('[data-out="ad-spend"]').innerText(), /тис|₴/);
  assert.equal(await p.evaluate(() => document.activeElement?.dataset?.k), 'ads', 'фокус на повзунку');
  assert.ok(await p.locator('#ad-donut circle[stroke="#e8505b"]').count(), 'у кільці є сегмент реклами');
});

await step('блогери: кнопка «+» додає допис, прогноз і витрати зростають', async () => {
  const e0 = await num('[data-out="est-bloggers"]'), sp0 = await num('[data-out="ad-spend"]');
  await p.click('.adc[data-k="bloggers"] [data-act="blog"][data-d="1"]'); await p.waitForTimeout(200);
  assert.equal((await mkt()).bloggers, 1); assert.ok(await num('[data-out="est-bloggers"]') > e0);
  assert.ok(await num('[data-out="ad-spend"]') > sp0, "витрати зросли"); assert.ok(await p.locator('#ad-donut circle[stroke="#7a63d8"]').count());
});

await step('минулий тиждень лишається в картках каналів без прогнозу; воронка й лендінг на місці', async () => {
  assert.match(await p.locator('.adc[data-k="social"] .adc-r').innerText(), /Минулого тижня/);
  assert.match(await p.locator('.adc[data-k="ads"] .adc-r').innerText(), /Прогноз/);
  assert.ok(await p.locator('text=Лендінг').count() || await p.locator('.card.adv').count());
});

await step('без помилок у консолі', async () => { assert.deepEqual(errors, []); });
await browser.close(); server.close();
