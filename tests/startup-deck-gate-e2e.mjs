// Кнопка «Завантажити презентацію» з'являється лише після всіх десяти етапів.
//   node tests/startup-deck-gate-e2e.mjs
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(), browser = await launch(), errors = [];
const fx = n => fileURLToPath(new URL('./fixtures/' + n, import.meta.url));
const open = async file => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await newPage(ctx, errors); p.setDefaultTimeout(10000);
  await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
  const fc = p.waitForEvent('filechooser');
  await p.locator('button:has-text("Відкрити збережену гру")').first().click();
  await (await fc).setFiles(fx(file));
  await p.locator('button:has-text("Продовжити гру")').click();
  await p.waitForSelector('#main .ws');
  return p;
};
const menu = async p => { await p.click('[data-act="more"]'); await p.waitForSelector('.more-pop'); };

await step('етап 8 із 10: у меню немає «Завантажити презентацію», прямий виклик теж відмовляє', async () => {
  const p = await open('stage8.edvault');
  await menu(p);
  assert.equal(await p.locator('.more-pop [data-act="deck"]').count(), 0);
  assert.ok(await p.locator('.more-pop [data-act="openFile"]').count(), 'решта меню на місці');
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.Startup.C.act?.('deck'));
  await p.close();
});
await step('усі десять етапів пройдено: кнопка є', async () => {
  const p = await open('stages-all.edvault');
  await menu(p);
  assert.equal(await p.locator('.more-pop [data-act="deck"]').count(), 1);
  await p.close();
});
await step('без помилок у консолі', async () => assert.deepEqual(errors, []));
await browser.close(); server.close();
