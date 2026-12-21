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
const student = { firstName: 'Мар’яна', lastName: 'Коваль-Лисенко', group: 'ІТ-24', startup: 'Совеня' };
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
  await step('Порожня форма повертає до даних учня й перевіряє всі поля по черзі', async () => {
    assert.deepEqual(await p.locator('#profile input[required]').evaluateAll(els => els.map(el => el.id)), Object.keys(student));
    await p.locator('.sv-end button').click();
    assert.equal(await p.locator('#profile input[aria-invalid=true]').count(), 4);
    assert.equal(await p.locator('textarea[aria-invalid=true]').count(), ids.length);
    for (const [id, value] of Object.entries(student)) {
      assert.equal(await focused(), id);
      await p.fill('#' + id, '  \u200b  ');
      await save();
      assert.equal(await focused(), id);
      await p.fill('#' + id, value);
      await save();
    }
    assert.equal(await focused(), ids[0]);
    assert.equal(await p.locator('#profile .sv-error:visible').count(), 0);
    assert.equal(downloads.length, 0);
  });
  const literal = 'Мій задум <img src=x onerror="window.injected=true"> & текст\nДруга думка.';
  await step('Чернетка відновлюється після перезавантаження без виконання HTML', async () => {
    await p.evaluate(() => localStorage.setItem('game-marker', 'keep'));
    for (const id of ids) await p.fill('#' + id, id === 'fund' ? ' \n \u200b ' : literal);
    await p.reload();
    for (const [id, value] of Object.entries(student)) assert.equal(await p.inputValue('#' + id), value);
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
    await p.selectOption('#jump', 'profile');
    assert.equal(await focused(), 'firstName');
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
    // Готовий PDF складається із зображень. Звіряємо підписи саме під час малювання аркушів.
    await p.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText;
      window.pdfText = [];
      CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
        window.pdfText.push(value);
        return draw.call(this, value, ...args);
      };
    });
    await p.fill('#fund', 'Ми обрали грант.');
    assert.equal(await p.locator('.sv-error:visible').count(), 0);
    const [d] = await Promise.all([p.waitForEvent('download'), save()]);
    assert.equal(d.suggestedFilename().normalize('NFC'), 'Мар’яна Коваль-Лисенко — Мій шлях у стартапі.pdf');
    const text = (await readFile(await d.path())).toString('latin1');
    assert.ok(text.startsWith('%PDF-'));
    assert.ok(text.endsWith('%%EOF\n'));
    assert.equal(text.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g)?.length, 2);
    const printed = await p.evaluate(() => window.pdfText);
    for (const value of [student.firstName + ' ' + student.lastName, student.group, student.startup]) {
      assert.equal(printed.filter(s => s === value).length, 2, value);
    }
    assert.equal(downloads.length, 1);
    assert.equal(await p.inputValue('#niche'), literal);
  });
  await step('Стара чернетка з усіма відповідями чекає на дані учня та зберігає текст', async () => {
    await p.evaluate(k => {
      const old = JSON.parse(localStorage.getItem(k));
      for (const input of document.querySelectorAll('#profile input')) delete old[input.id];
      localStorage.setItem(k, JSON.stringify(old));
    }, key);
    await p.reload();
    await p.click('#resume');
    assert.equal(await focused(), 'firstName');
    await save();
    assert.equal(downloads.length, 1);
    assert.equal(await p.inputValue('#niche'), literal);
    assert.equal(await p.locator('.sv-end.is-done').count(), 0);
    for (const [id, value] of Object.entries(student)) await p.fill('#' + id, value);
    await p.fill('#firstName', '  Мар’яна / ');
    await p.fill('#lastName', 'Коваль:*?');
    const [d] = await Promise.all([p.waitForEvent('download'), save()]);
    assert.equal(d.suggestedFilename().normalize('NFC'), 'Мар’яна Коваль — Мій шлях у стартапі.pdf');
  });
  await step('Кошик потребує підтвердження й очищає лише опитування', async () => {
    await p.click('#clear');
    assert.equal(await focused(), 'cancel');
    await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('#niche'), literal);
    await p.click('#clear');
    await p.click('#cancel');
    assert.equal(await p.inputValue('#group'), student.group);
    assert.equal(await p.inputValue('#niche'), literal);
    await p.click('#clear');
    await p.click('#erase');
    await p.reload();
    assert.equal(await p.evaluate(k => localStorage.getItem(k), key), null);
    assert.equal(await p.evaluate(() => localStorage.getItem('game-marker')), 'keep');
    assert.ok(await p.locator('input, textarea').evaluateAll(list => list.every(el => !el.value)));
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
