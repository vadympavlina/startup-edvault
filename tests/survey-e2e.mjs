// Окрема сторінка підсумків. Запуск — npm run test:e2e -- survey
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';
import { STAGES } from '../startupsim/js/stages.js';

const server = await startServer(), browser = await launch(), errors = [];
const key = 'edvault.startup.survey.v1';
const url = server.url + '/survey/';
const p = await newPage(await browser.newContext({ viewport: { width: 1366, height: 900 } }), errors);
p.setDefaultTimeout(7000);
const ids = STAGES.map(s => s.id);
const save = () => p.click('.sv-bar button[type=submit]');
const focused = () => p.evaluate(() => document.activeElement.id);
const downloads = [];
p.on('download', d => downloads.push(d));

try {
  await p.goto(url);
  await step('Для кожного етапу гри є одне запитання, поле й підказка', async () => {
    assert.deepEqual(await p.locator('textarea[required]').evaluateAll(els => els.map(el => el.id)), ids);
    assert.deepEqual(await p.locator('#cards h2').allTextContents(), STAGES.map(s => s.t));
    assert.equal(await p.locator('#cards label').count(), ids.length);
    assert.equal(await p.locator('.sv-note:visible').count(), 0);
    await p.locator('.sv-hint').first().click();
    assert.equal(await p.locator('.sv-note:visible').count(), 1);
    await p.locator('.sv-hint').first().click();
    await p.locator('#stages button').nth(3).click();
    assert.equal(await focused(), ids[3]);
  });
  await step('Порожня форма не завантажує PDF та повертає до першого запитання', async () => {
    await p.locator('.sv-end button').click();
    assert.equal(await focused(), ids[0]);
    assert.equal(await p.locator('textarea[aria-invalid=true]').count(), ids.length);
    assert.equal(downloads.length, 0);
  });
  const literal = 'Мій задум <img src=x onerror="window.injected=true"> & текст\nДруга думка.';
  await step('Чернетка відновлюється після перезавантаження без виконання HTML', async () => {
    await p.evaluate(() => localStorage.setItem('game-marker', 'keep'));
    for (const id of ids) await p.fill('#' + id, id === 'fund' ? ' \n \u200b ' : literal);
    await p.reload();
    assert.equal(await p.inputValue('#niche'), literal);
    assert.equal(await p.evaluate(() => window.injected), undefined);
    await p.click('#resume');
    assert.equal(await focused(), 'fund');
    assert.equal(await p.locator('progress').first().getAttribute('value'), String(ids.length - 1));
  });
  await step('На телефоні видно перший пропуск навіть після переходу на останній етап', async () => {
    for (const width of [1366, 1024, 840, 768, 320, 390]) {
      await p.setViewportSize({ width, height: 820 });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'ширина ' + width);
    }
    await p.selectOption('#jump', 'law');
    assert.equal(await focused(), 'law');
    await save();
    assert.equal(await focused(), 'fund');
    const visible = await p.evaluate(() => {
      const rect = document.activeElement.getBoundingClientRect();
      return rect.top >= document.querySelector('header').getBoundingClientRect().bottom && rect.bottom < innerHeight;
    });
    assert.ok(visible);
    assert.equal(await p.locator('.sv-error:visible').count(), 1);
    assert.equal(downloads.length, 0);
  });
  await step('Після заповнення завантажується один багатосторінковий PDF A4', async () => {
    await p.fill('#fund', 'Ми обрали грант.');
    assert.equal(await p.locator('.sv-error:visible').count(), 0);
    const [d] = await Promise.all([p.waitForEvent('download'), save()]);
    assert.match(d.suggestedFilename(), /\.pdf$/);
    const text = (await readFile(await d.path())).toString('latin1');
    assert.ok(text.startsWith('%PDF-'));
    assert.ok(text.endsWith('%%EOF\n'));
    assert.equal(text.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g)?.length, 2);
    assert.equal(downloads.length, 1);
    assert.equal(await p.inputValue('#niche'), literal);
  });
  await step('Кошик потребує підтвердження й очищає лише опитування', async () => {
    await p.click('#clear');
    assert.equal(await focused(), 'cancel');
    await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('#niche'), literal);
    await p.click('#clear');
    await p.click('#cancel');
    assert.equal(await p.inputValue('#niche'), literal);
    await p.click('#clear');
    await p.click('#erase');
    await p.reload();
    assert.equal(await p.evaluate(k => localStorage.getItem(k), key), null);
    assert.equal(await p.evaluate(() => localStorage.getItem('game-marker')), 'keep');
    assert.ok(await p.locator('textarea').evaluateAll(list => list.every(el => !el.value)));
  });
  await step('Пошкоджена чернетка або переповнене сховище не блокують форму', async () => {
    await p.evaluate(k => localStorage.setItem(k, '{'), key);
    await p.reload();
    await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('QuotaExceededError'); }; });
    await p.fill('#niche', 'Перша відповідь');
    assert.ok(await p.isVisible('#status.is-error'));
    assert.equal(await p.inputValue('#niche'), 'Перша відповідь');
    assert.deepEqual(errors, []);
  });
} finally {
  await browser.close();
  server.close();
}
