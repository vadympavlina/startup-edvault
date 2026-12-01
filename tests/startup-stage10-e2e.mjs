// Браузерна перевірка етапу 10 «Право й захист»: нове оформлення вправ і проходження основних кроків.
//   node tests/startup-stage10-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.Startup.sim.s)));
const go = v => p.evaluate(v => window.Startup.C.go(v), v);
const cls = n => p.locator(`.ex-steps li:nth-child(${n}) button`).getAttribute('class').then(c => c || '');

await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');
await p.evaluate(() => { window.Startup.sim.s.flags.st9 = 9; });

await step('усі шість вправ: одне пояснення й кроки, без старих блоків', async () => {
  for (const ex of ['trademark', 'contract', 'founders', 'privacy', 'ipown', 'terms']) {
    await go('ex-' + ex); await p.waitForSelector(`.ex[data-ex-root="${ex}"]`);
    assert.equal(await p.locator('.ex-intro.neo').count(), 1, ex);
    assert.equal(await p.locator('.ex-steps li').count(), 3, ex + ': кроки');
    assert.equal(await p.locator('.ex-help, .ex-map').count(), 0, ex + ': старих блоків немає');
    assert.ok(await p.locator('.hl5').count() >= 1, ex + ': є пояснення біля розділів');
    assert.ok(await p.locator('.q').count() >= 1 || ex === 'terms' && await p.locator('.q').count() >= 1, ex + ': є «?»');
  }
});

await step('торгова марка: підібрати захист, перевірити назву, обрати класи', async () => {
  await go('ex-trademark'); await p.waitForSelector('.quiz');
  const right = { name: 'tm', logo: 'tm', code: 'cr', site: 'dm', texts: 'cr', algo: 'ts' };
  for (const [k, v] of Object.entries(right)) await p.locator(`[data-ex="trademark"][data-p="m.${k}"][data-v="${v}"]`).click();
  assert.match(await cls(1), /done/);
  await p.fill('[data-exi="trademark"][data-p="name"]', 'Знайка');
  await p.locator('[data-do="set"][data-p="cl"][data-v="41"]').click();
  await p.click('[data-do="check"]');
  await p.waitForSelector('text=Що знайшлось у реєстрі');
  assert.match(await p.locator('.x-tip.bad').first().innerText(), /той самий клас|тому ж класі/);
  await p.locator('[data-do="set"][data-p="dec"][data-v="change"]').click();
  assert.match(await cls(2), /done/);
  await p.locator('[data-do="tog"][data-p="cls"][data-v="35"]').click();
  assert.match(await cls(3), /done/);
});

await step('договір: пастки підсвічуються, обов’язкові умови, правило', async () => {
  await go('ex-contract'); await p.waitForSelector('.quiz');
  for (const i of [1, 2, 4, 6]) await p.locator(`[data-do="tog"][data-p="t"][data-v="${i}"]`).click();
  await p.click('[data-do="reveal"]');
  assert.equal(await p.locator('.quiz .x-tip.ok').count(), 4);
  assert.match(await cls(1), /done/);
  for (const k of ['sub', 'price', 'time', 'acc', 'liab', 'ip']) await p.locator(`[data-do="tog"][data-p="k"][data-v="${k}"]`).click();
  assert.match(await cls(2), /done/);
  await p.fill('[data-exi="contract"][data-p="why"]', 'Спершу приберу нескінченні правки, бо вони з’їдають час');
  assert.match(await cls(3), /done/);
});

await step('співзасновники: сума, вестинг і сценарій «розробник пішов»', async () => {
  await go('ex-founders'); await p.waitForSelector('.xsl');
  assert.match(await p.locator('.mvpbar').innerText(), /100 зі 100/);
  await p.locator('[data-do="set"][data-p="term"][data-v="4"]').click();
  await p.locator('[data-do="set"][data-p="cliff"][data-v="12"]').click();
  await p.click('[data-do="run"]');
  await p.waitForSelector('text=Що буде, якщо розробник піде');
  assert.match(await p.locator('.kpis3').innerText(), /0%/);
  assert.match(await cls(1), /done/);
  assert.match(await cls(2), /done/);
});

await step('дані: вид даних, заходи, витік', async () => {
  await go('ex-privacy'); await p.waitForSelector('.quiz');
  const a = ['p', 'p', 's', 'n', 'p', 's', 'n', 's'];
  for (let i = 0; i < a.length; i++) await p.locator(`[data-do="set"][data-p="a.${i}"][data-v="${a[i]}"]`).click();
  assert.match(await cls(1), /done/);
  for (const k of ['pol', 'cons', 'enc', 'del', 'min']) await p.locator(`[data-do="tog"][data-p="m"][data-v="${k}"]`).click();
  assert.match(await cls(2), /done/);
  await p.locator('[data-do="set"][data-p="q.0"][data-v="1"]').click();
  await p.locator('[data-do="set"][data-p="q.1"][data-v="0"]').click();
  assert.match(await cls(3), /done/);
  const s = await S(); assert.equal(s.ex.d.privacy.m.length, 5);
});

assert.deepEqual(errors, [], 'помилки консолі: ' + errors.join('; '));
await browser.close(); server.close();
console.log('готово');
