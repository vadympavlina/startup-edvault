// Симуляція як «живе» життя компанії: час іде, перемотування зупиняється на листах, є застереження перед місяцем.
//   node tests/startup-live-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(), browser = await launch(), errors = [];
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const p = await newPage(ctx, errors); p.setDefaultTimeout(15000);
const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.Startup.sim.s)));
await p.goto(server.url + '/'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.wizard');
await p.click('[data-w="next"]'); await p.click('[data-w="next"]'); await p.fill('[data-w="name"]', 'Марта'); await p.fill('[data-w="company"]', 'Записатись'); await p.click('[data-w="next"]');
await p.waitForSelector('#main .ws');
await p.evaluate(() => { const s = window.Startup.sim.s; s.flags.simStarted = true; s.flags.st9 = 9; s.company.form = 'fop'; window.Startup.C.render(); });

async function until(p, fn, arg, timeout = 15000) {
  const t0 = Date.now();
  for (;;) {
    if (await p.evaluate(fn, arg)) return;
    if (Date.now() - t0 > timeout) throw new Error('until: таймаут');
    await p.waitForTimeout(100);
  }
}

await step('головна в симуляції: живий офіс, керування часом, застереження', async () => {
  assert.equal(await p.locator('.lv .lv-scene').count(), 1);
  assert.equal(await p.locator('.speed button').count(), 4);
  assert.match(await p.locator('.lv-hud').getAttribute('title'), /зупиниться саме/); assert.equal(await p.locator('.lv-warn').count(), 0, 'жовтої плашки немає');
  assert.match(await p.locator('#lv-run').innerText(), /Пауза/);
  assert.match(await p.locator('.lv canvas.lv-city').getAttribute('aria-label'), /Записатись/, 'підпис міста містить назву компанії');
  assert.ok(await p.locator('.lv canvas.lv-city').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] !== d[i + 1] || d[i + 1] !== d[i + 2]) n++; return n > 200; }), 'місто намальовано (не порожнє полотно)');
});

await step('«Грати»: час іде (годинник міняється), «Пауза» зупиняє', async () => {
  const c0 = await p.locator('#lv-clock').innerText();
  await p.click('[data-act="liveToggle"]');
  await until(p, c => document.querySelector('#lv-clock')?.textContent !== c, c0);
  assert.match(await p.locator('#lv-run').innerText(), /Іде час/);
  await p.click('[data-act="liveToggle"]');
  assert.match(await p.locator('#lv-run').innerText(), /Пауза/);
  const t = await p.locator('#lv-clock').innerText(); await p.waitForTimeout(1500);
  assert.equal(await p.locator('#lv-clock').innerText(), t, 'на паузі час стоїть');
});

await step('«Тиждень»: перемотується, показується підсумок, тиждень збільшився', async () => {
  const w0 = (await S()).week;
  await p.click('[data-act="endWeek"]');
  await p.waitForSelector('.md.week');
  assert.equal((await S()).week, w0 + 1);
  await p.keyboard.press('Escape');
});

await step('«Місяць»: застереження з прогнозом, потім чотири тижні й підсумок місяця', async () => {
  const w0 = (await S()).week;
  await p.click('[data-act="liveFf"][data-n="month"]');
  await p.waitForSelector('.md');
  assert.match(await p.locator('.md').innerText(), /зупиниться сама[\s\S]*близько/);
  await p.click('.md [data-v="1"], .md .btn.primary');
  // місяць закінчується підсумком, а якщо раніше прийшов лист чи мало грошей, то зупиняється з поясненням
  await until(p, () => document.querySelector('.md.week')?.innerText.includes('Місяць позаду') || (document.querySelector('#lv-note')?.innerText || '').includes('зупинено'), null, 60000);
  assert.ok((await S()).week > w0, 'пройшло кілька тижнів');
  await p.keyboard.press('Escape');
});

await step('лист, що чекає рішення, зупиняє перемотування й не дає пустити час', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.product.launched = true; S.trigger('competitor'); S.s.inbox.filter(m => m.choices && m.chosen == null).forEach(m => { m.until = S.s.week; }); window.Startup.C.render(); });
  assert.ok(await p.evaluate(() => window.Startup.sim.s.inbox.some(m => m.choices && m.chosen == null && m.until === window.Startup.sim.s.week)));
  await p.click('[data-act="liveToggle"]');
  await until(p, () => /лист/i.test(document.querySelector('#lv-note')?.innerText || ''));
  assert.match(await p.locator('#lv-note').innerText(), /лист/i);
  assert.match(await p.locator('#lv-run').innerText(), /Пауза/);
  assert.ok(await p.locator('#lv-note [data-act="go"]').count() >= 1, 'є кнопка до пошти');
});

await step('місто завжди має розробку й маркетинг, щоб ними керувати', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.team.push({ id: 'm9', name: 'Оксана Бойко', role: 'dev', skill: 3, salary: 40000, morale: 80, joined: 0, fem: true }); window.Startup.C.render(); });
  assert.match(await p.locator('canvas.lv-city').getAttribute('data-b'), /dev.*mkt/);
  assert.match(await p.locator('canvas.lv-city').getAttribute('aria-label'), /розробка/);
  assert.equal(await p.locator('.lv .sr-only button[data-k="dev"]').count(), 1, 'є доступна кнопка до будівлі «Розробка»');
});

await step('панелі будівель: ті самі дії, що в розділах (години, бюджет, ціна, черга функцій, закриття)', async () => {
  const open = async k => { await p.locator(`.lv .sr-only button[data-k="${k}"]`).first().evaluate(b => b.click()); await p.waitForSelector('.lv .cb'); };
  await open('hq');
  const h0 = await p.evaluate(() => window.Startup.sim.s.hours.content);
  await p.click('.cb [data-act="hrs"][data-k="content"][data-d="1"]');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.hours.content), (Math.round(h0 / 5) + 1) * 5, 'години змінились як у розділі «Головна»');
  await open('mkt');
  await p.locator('.cb [data-in="budget"][data-k="ads"]').fill('20000');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.mkt.ads), 20000, 'бюджет реклами');
  assert.match(await p.locator('.cb [data-out="b-ads"]').innerText(), /20/);
  await open('app');
  await p.locator('.cb [data-in="price"]').first().fill('150');
  assert.equal(await p.evaluate(() => Object.values(window.Startup.sim.s.price).includes(150)), true, 'ціна');
  await open('dev');
  const q0 = await p.evaluate(() => window.Startup.sim.s.product.queue.length);
  if (await p.locator('.cb [data-act="queue"]').count()) { await p.locator('.cb [data-act="queue"]').first().click(); assert.equal(await p.evaluate(() => window.Startup.sim.s.product.queue.length), q0 + 1, 'функція додалась у чергу'); }
  await p.click('.cb [data-act="bpClose"]');
  assert.equal(await p.locator('.lv .cb').count(), 0, 'панель закривається');
  await open('hq'); await p.keyboard.press('Escape');
  assert.equal(await p.locator('.lv .cb').count(), 0, 'Esc закриває панель');
});

await step('місії: картка з прогресом, виконана місія відзначається й дає повідомлення', async () => {
  assert.ok(await p.locator('.lv-ms .ms').count() >= 1 && await p.locator('.lv-ms .ms').count() <= 3, 'до трьох відкритих місій');
  assert.ok(await p.locator('.lv-ms .ms-b[role="meter"]').count() >= 1, 'є смужки прогресу');
  const before = await p.evaluate(() => JSON.stringify(window.Startup.sim.s.flags.missions || {}));
  await p.evaluate(() => { const S = window.Startup.sim; S.s.product.built = Object.keys(S.I.features).slice(0, 3); window.Startup.C.render(); });
  assert.equal(await p.evaluate(() => !!window.Startup.sim.s.flags.missions.feat3), true, 'місію «Три функції в продукті» відзначено');
  await p.waitForSelector('.toast:has-text("Місія виконана")', { timeout: 6000 });
  assert.notEqual(before, await p.evaluate(() => JSON.stringify(window.Startup.sim.s.flags.missions)), 'стан місій змінився');
});

await step('кризи й конкурент: лист-криза відкриває штаб з тегом, конкурент є в місті, знижка ціни працює', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.inbox.filter(m => m.choices && m.chosen == null).forEach(m => { m.chosen = 0; }); S.s.product.launched = true; S.trigger('competitor'); S.s.inbox.filter(m => m.choices && m.chosen == null).forEach(m => { m.until = S.s.week; }); window.Startup.C.render(); });
  assert.match(await p.locator('canvas.lv-city').getAttribute('data-b'), /rival/, 'конкурент є в місті');
  await p.click('[data-act="liveToggle"]');
  await p.waitForSelector('.lv .cb');
  const tg = await p.locator('.cb .cb-tag').allInnerTexts(); assert.ok(tg.some(t => /Криза: Конкурент/i.test(t)), 'тег кризи: ' + JSON.stringify(tg));
  assert.equal(await p.locator('.cb .cb-l.cb-bad').count() >= 1, true, 'картка кризи підсвічена');
  assert.match(await p.locator('#lv-note').innerText(), /лист/i, 'пояснення зупинки лишається');
  const choose = p.locator('.cb [data-act="choose"]').first(); await choose.click();
  assert.equal(await p.evaluate(() => window.Startup.sim.s.inbox.every(m => !m.choices || m.chosen != null)), true, 'рішення ухвалено з картки');
  await p.locator('.lv .sr-only button[data-k="rival"]').first().evaluate(b => b.click()); await p.waitForSelector('.cb [data-act="bpCut"]');
  const k = await p.evaluate(() => window.Startup.sim.s.target), p0 = await p.evaluate(k => window.Startup.sim.s.price[k], k);
  if (p0 > 0 && await p.evaluate(() => window.Startup.sim.s.model) !== 'free') { await p.click('.cb [data-act="bpCut"]'); assert.ok(await p.evaluate(k => window.Startup.sim.s.price[k], k) < p0, 'ціна знижена'); }
  assert.ok(await p.locator('.cb .cb-f').count() >= 1 || await p.locator('.cb .cb-i').count() >= 1, 'показано, хто конкурує');
});

await step('наймання в панелі: кандидат на роль, співбесіда відкриває рівень, пропозиція через ту саму форму', async () => {
  await p.evaluate(() => { const S = window.Startup.sim; S.s.cash = 400000; S.s.candidates = [{ id: 'cT', name: 'Тест Тестович', fem: false, role: 'dev', skill: 3, ask: 40000, trait: 0, seen: false, lo: 2, hi: 4 }, { id: 'cS', name: 'Анна Допомога', fem: true, role: 'support', skill: 2, ask: 22000, trait: 0, seen: false, lo: 1, hi: 3 }]; S.s.flags.meets = 0; window.Startup.C.render(); });
  await p.locator('.lv .sr-only button[data-k="dev"]').first().evaluate(b => b.click()); await p.waitForSelector('.lv .cb');
  assert.match(await p.locator('.cb').innerText(), /Тест Тестович/, 'кандидат-розробник у панелі розробки');
  assert.equal(await p.locator('.cb', { hasText: 'Анна Допомога' }).count(), 0, 'кандидат підтримки тут не показаний');
  await p.click('.cb [data-act="meet"][data-id="cT"]');
  assert.match(await p.locator('.cb').innerText(), /рівень 3 з 5/, 'після співбесіди видно точний рівень');
  const n0 = await p.evaluate(() => window.Startup.sim.s.team.length);
  await p.click('.cb [data-act="offer"][data-id="cT"]'); await p.waitForSelector('.md [data-o="go"]');
  await p.evaluate(() => { const S = window.Startup.sim; S.r.chance = () => true; });
  await p.click('.md [data-o="go"]');
  assert.equal(await p.evaluate(() => window.Startup.sim.s.team.length), n0 + 1, 'людину найнято з панелі');
  await p.waitForSelector('.cb:has-text("Тест Тестович")');
  assert.equal(await p.locator('.cb [data-act="fire"]').count() >= 1, true, 'є кнопка звільнення');
  await p.locator('.lv .sr-only button[data-k="sup"]').first().evaluate(b => b.click()); await p.waitForSelector('.cb:has-text("Анна Допомога")');
});

assert.deepEqual(errors, [], 'помилки консолі: ' + errors.join('; '));
await browser.close(); server.close();
console.log('готово');
