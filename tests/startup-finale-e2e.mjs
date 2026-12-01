// Фінальний підсумок: три кінцівки, оцінка, графіки, ключові моменти, рішення, картинка 16:9.
//   node tests/startup-finale-e2e.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const p = await newPage(await browser.newContext({ viewport: { width: 1440, height: 1200 } }), errors);
p.setDefaultTimeout(10000);
await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]').catch(() => {});
await p.waitForSelector('#main .ws');
await p.evaluate(() => {
  const S = window.Startup.sim; S.s.flags.simStarted = true; S.s.flags.format = 'online'; S.s.flags.st9 = 9; S.s.product.launched = true; S.s.product.launchWeek = 8;
  for (let i = 0; i < 40 && !S.s.over; i++) { for (const m of S.s.inbox) if (m.choices && m.chosen == null) { try { S.choose(m.id, 0); } catch (e) { /* лист без вибору */ } } S.endWeek(); }
});
const show = kind => p.evaluate(k => { const S = window.Startup.sim; S.s.over = k === 'sold' ? { kind: k, week: S.s.week, value: S.valuation() } : { kind: k, week: S.s.week }; window.Startup.C.ending(); }, kind);
const close = async () => { await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.md-back').forEach(e => e.remove())); };

await step('кінець за часом: оцінка, п’ять напрямів, три графіки, поради', async () => {
  await show('time');
  const m = p.locator('.md.finale'); await m.waitFor();
  assert.match(await m.locator('.fin-grade').getAttribute('aria-label'), /Оцінка [A-E]/);
  assert.equal(await m.locator('.fin-bar').count(), 5);
  assert.equal(await m.locator('svg.fin-chart').count(), 3);
  assert.ok(await m.locator('.fin-adv li').count() >= 1);
  assert.match(await m.locator('.fin-kpi').innerText(), /Оцінка компанії/);
  assert.doesNotMatch(await m.innerText(), /undefined|NaN|\[object|Infinity/);
});
await step('банкрутство: без оцінки компанії, є поради; продаж: сума в тексті', async () => {
  await close(); await show('bankrupt');
  const t = await p.locator('.md.finale').innerText();
  assert.match(t, /Компанія закрилася/); assert.match(t, /Оцінка компанії\s*—/);
  await close(); await show('sold');
  assert.match(await p.locator('.md.finale').innerText(), /Компанію продано/);
});
await step('картинка 16:9: завантаження PNG 1920×1080', async () => {
  const dl = p.waitForEvent('download');
  await p.click('[data-act-end="image"]');
  const d = await dl; const f = await d.path(); const b = readFileSync(f);
  assert.equal(b.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1920, 1080]);
});
await step('«Нова гра» відкриває майстер, «Звіт» — розділ звіту', async () => {
  await p.click('.md.finale [data-act-end="report"]');
  await p.locator('.md.finale').waitFor({ state: 'detached' });
  await show('time'); await p.click('[data-act-end="new"]');
  await p.waitForSelector('.wizard');
});
await step('жодної помилки в консолі', async () => { assert.deepEqual(errors, []); });
await browser.close(); server.close?.();
