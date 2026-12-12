// Симулятор стартапу · перевірка рушія (без браузера): node --test tests/startup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, okState, Sim, money, WEEKS } from '../startupsim/js/sim.js';
import { autoplay, smartWeek, recklessWeek } from '../startupsim/js/bots.js';
import { IDEAS, INVESTORS } from '../startupsim/js/data.js';
import { assumptionsVsReality } from '../startupsim/js/custom.js';
import { packGame, unpackGame, serializeGame, fileName, translit, checksum } from '../startupsim/js/file.js';

const fresh = (o = {}) => newGame({ idea: 'homework', founder: 'Тест', company: 'Тест', seed: 7, ...o });
const build = (S, ids) => { for (const id of ids) S.s.product.built.push(id); };

test('нова гра: коректний стан, лист від наставниці, кандидати', () => {
  const S = fresh();
  assert.ok(okState(S.s));
  assert.equal(S.s.cash, 150000);
  assert.equal(S.stake(), 1);
  assert.equal(S.s.inbox[0].from, 'Наставниця Ірина');
  assert.equal(S.s.candidates.length, 4);
  const F = fresh({ fff: true });
  assert.equal(F.s.cash, 450000);
  assert.ok(Math.abs(F.stake() - .9) < .001);
});

test('гроші від родини й друзів можна взяти пізніше, на етапі 5, і лише один раз', () => {
  const S = fresh();
  assert.equal(S.hasFff(), false);
  assert.equal(S.takeFff(), true);
  assert.equal(S.s.cash, 450000);
  assert.ok(Math.abs(S.stake() - .9) < .001);
  assert.equal(S.takeFff(), false, 'повторно не додає гроші');
  assert.equal(S.s.cash, 450000);
  assert.ok(okState(S.s));
});

test('інтерв\'ю: правильні запитання дають дані, підказувальні — оманливі', () => {
  const S = fresh();
  S.s.hours.customers = 9;
  assert.equal(S.talksLeft(), 3);
  S.startInterview('parents');
  for (const q of ['last', 'spend', 'where']) assert.ok(S.ask(q));
  assert.equal(S.ask('worst'), null, 'більше трьох запитань не можна');
  S.finishInterview();
  const K = S.s.know.parents;
  assert.equal(K.good, 1); assert.equal(K.pains.length, 1); assert.equal(Object.keys(K.ch).length, 1);
  S.startInterview('parents'); S.ask('like'); S.ask('pay'); S.ask('would'); S.finishInterview();
  assert.equal(K.bad, 1); assert.equal(K.likes, 2); assert.equal(K.badWtps.length, 1);
  assert.ok(K.badWtps[0] > S.seg('parents').wtp * .9, 'відповідь «скільки б заплатили» завищена');
  S.startInterview('parents'); S.finishInterview();
  assert.equal(S.talksLeft(), 1, 'порожня розмова не зараховується');
  S.startInterview('parents'); S.ask('last'); S.finishInterview();
  assert.equal(S.talksLeft(), 0);
  assert.equal(S.startInterview('parents'), null, 'годин на інтерв\'ю більше немає');
  assert.ok(S.s.ach.firstTalk);
});

test('до запуску люди потрапляють у лист очікування, після — стають користувачами', () => {
  const S = fresh(); S.s.target = 'parents'; S.s.hours.content = 20;
  for (let i = 0; i < 6; i++) S.endWeek();
  assert.ok(S.s.users.parents.wait > 0);
  assert.equal(S.activeUsers(), 0);
  assert.equal(S.launch(), false, 'без жодної функції запуск неможливий');
  build(S, ['photo', 'steps']);
  assert.ok(S.launch());
  S.endWeek(); S.endWeek();
  assert.ok(S.activeUsers() > 0);
});

test('без функції оплати й реєстрації компанії гроші не надходять', () => {
  const S = fresh(); S.s.target = 'parents'; S.s.hours.content = 25; S.s.mkt.ads = 20000; S.s.cash = 5e6;
  build(S, ['photo', 'steps', 'report']); S.launch();
  for (let i = 0; i < 8; i++) S.endWeek();
  assert.equal(S.paidUsers(), 0, 'без оплати ніхто не платить');
  build(S, ['pay']);
  for (let i = 0; i < 6; i++) S.endWeek();
  assert.equal(S.paidUsers(), 0, 'без реєстрації ФОП/ТОВ оплата не працює');
  assert.ok(S.s.last.notes.some(n => /не зареєстровано/.test(n)));
  S.register('fop');
  for (let i = 0; i < 8; i++) S.endWeek();
  assert.ok(S.paidUsers() > 0);
  assert.ok(S.history?.length !== 0 && S.s.history.at(-1).rev > 0);
});

test('B2B: школи не купують без обов\'язкових функцій', () => {
  const S = fresh({ seed: 3 }); S.setTarget('schools'); S.s.hours.sales = 30; S.s.cash = 5e6; S.register('tov');
  build(S, ['photo', 'steps', 'pay']); S.launch();
  for (let i = 0; i < 14; i++) S.endWeek();
  assert.equal(S.paidUsers('schools'), 0);
  assert.ok(S.missingReq('schools').length === 2);
  build(S, ['security', 'teacher']);
  for (let i = 0; i < 16; i++) S.endWeek();
  assert.ok(S.paidUsers('schools') > 0);
});

test('пристрої: продаж обмежений складом, партія оплачується наперед', () => {
  const S = newGame({ idea: 'plant', seed: 5 }); S.s.cash = 3e6; S.register('fop'); S.s.hours.content = 25; S.s.mkt.ads = 30000;
  build(S, ['sensors', 'app', 'pay']); S.launch();
  for (let i = 0; i < 5; i++) S.endWeek();
  assert.equal(S.paidUsers(), 0, 'склад порожній — продажів немає');
  assert.ok(S.s.history.some(h => Object.values(h.seg).some(x => x.lostStock > 0)) || S.s.last.notes.some(n => /Склад/.test(n)));
  const cash = S.s.cash; assert.ok(S.orderBatch(200)); assert.equal(Math.round(cash - S.s.cash), 200 * S.s.unitCost);
  for (let i = 0; i < 6; i++) S.endWeek();
  assert.ok(S.paidUsers() > 0);
});

test('інвестори: потрібне ТОВ, пітч-дек, пропозиція розмиває частку', () => {
  const S = newGame({ idea: 'booking', seed: 11 });
  const angel = INVESTORS.find(i => i.id === 'angel2');
  assert.ok(S.needsOf(angel).some(n => /ТОВ/.test(n)));
  S.s.deck.slides = ['logo', 'ask', 'problem'];
  const bad = S.deckScore();
  S.s.deck.slides = ['problem', 'solution', 'market', 'traction', 'model', 'compet', 'team', 'ask'];
  assert.ok(S.deckScore() > .95 && bad < .4);
  // готуємо компанію до інвестиції
  S.register('tov'); S.s.cash = 1e6; build(S, ['calendar', 'remind', 'pay']); S.launch();
  S.s.users.masters.paid = 120; S.s.history.push({ week: 0, mrr: 30000, rev: 1, cost: 1, cash: 0 });
  S.s.hours.invest = 6;
  assert.ok(S.pitch('angel2').ok);
  S.s.inv.angel2.deck = 1; S.resolvePitch('angel2');
  const st = S.s.inv.angel2;
  if (st.status === 'offer') {
    const before = S.stake(), cash = S.s.cash;
    assert.ok(S.acceptOffer('angel2'));
    assert.ok(S.stake() < before);
    assert.ok(Math.abs(S.stake() - before * (1 - st.offer.take)) < 1e-6);
    assert.equal(S.s.cash, cash + st.offer.amount);
    assert.ok(S.s.ach.raised);
  } else assert.equal(st.status, 'rejected');
});

test('грант: схвалюють лише після інтерв\'ю й з чесними цифрами', () => {
  const S = fresh(); S.register('fop'); S.s.hours.invest = 6;
  assert.ok(S.pitch('grant').ok);
  S.resolvePitch('grant');
  assert.equal(S.s.inv.grant.status, 'rejected');
  assert.equal(S.pitch('grant').ok, false, 'подати можна лише раз');
  const T = fresh({ seed: 9 }); T.register('fop'); T.s.hours.invest = 6;
  T.s.know.parents.good = 8; build(T, ['photo']); T.launch();
  T.pitch('grant'); const cash = T.s.cash; T.resolvePitch('grant');
  assert.equal(T.s.inv.grant.status, 'invested');
  assert.equal(T.s.cash, cash + 400000);
  assert.equal(T.stake(), 1, 'грант не забирає частку');
});

test('кредит: щотижневі платежі з відсотками, повертаєте більше, ніж узяли', () => {
  const S = fresh(); S.register('fop');
  assert.equal(S.loanLimit(), 0, 'без історії виручки кредит не дають');
  for (let i = 0; i < 8; i++) S.s.history.push({ week: i, rev: 20000, cost: 5000, mrr: 0, cash: 0 });
  const lim = S.loanLimit(); assert.ok(lim > 0);
  assert.ok(S.takeLoan(lim));
  assert.ok(S.s.loan.pay * S.s.loan.n > lim);
  const owed = S.s.loan.owed; S.endWeek();
  assert.ok(S.s.loan.owed < owed);
  assert.equal(S.takeLoan(1000), false, 'другий кредит не дають');
});

test('краудфандинг: «все або нічого»', () => {
  const S = fresh({ seed: 2 }); S.s.target = 'parents';
  assert.ok(S.startCrowd(100000000, 200));
  for (let i = 0; i < 5; i++) S.endWeek();
  assert.equal(S.s.crowd.status, 'failed');
  assert.ok(S.s.inbox.some(m => /не зібрала мету/.test(m.title)));
});

test('фриланс: безпечна угода повертає гроші, оплата напряму — ні', () => {
  const S = fresh({ seed: 4 }); S.s.cash = 1e6;
  const list = S.freelancers('logo'); const f = list[0]; f.scam = true;
  assert.ok(S.order('logo', f.id, true));
  const g = list[1]; g.scam = true;
  assert.ok(S.order('logo', g.id, false));
  for (let i = 0; i < 3; i++) S.endWeek();
  const [a, b] = S.s.orders;
  assert.equal(a.status, 'refund'); assert.equal(b.status, 'lost');
  // власне замовлення: передоплата + оплата після виконання
  S.refreshGigs(); const gig = S.s.gigs[0], cash = S.s.cash;
  assert.ok(S.takeGig(gig.id, 'prepay'));
  assert.ok(S.s.cash > cash);
  S.s.hours.freelance = 40; for (let i = 0; i < 3; i++) S.endWeek();
  assert.equal(S.s.gigsDone, 1); assert.ok(S.s.gigIncome >= gig.pay * .99);
});

test('інвестування: депозит до 3 місяців без відсотків, мем-токен обвалюється', () => {
  const S = fresh(); S.s.cash = 1e6;
  assert.ok(S.buy('deposit', 100000));
  for (let i = 0; i < 4; i++) S.endWeek();
  const got = S.sell('deposit');
  assert.equal(got, 100000, 'раннє зняття — лише вкладене');
  assert.ok(S.buy('meme', 10000)); assert.ok(S.s.flags.memeBought);
  for (let i = 0; i < 5; i++) S.endWeek();
  assert.ok(S.s.port.meme.v < 10000 * .3, 'шахрайський токен обвалився');
});

test('спринт фіксує план і результат', () => {
  const S = fresh(); S.s.hours.product = 30;
  assert.ok(S.startSprint(['photo', 'steps']));
  S.endWeek(); S.endWeek();
  assert.equal(S.s.sprint, null);
  const sp = S.s.sprints[0]; assert.ok(sp.planned > 0 && sp.done > 0 && sp.burn.length >= 2);
  assert.ok(S.retro('tests'));
  assert.equal(S.retroBugs(), .65);
});

test('бренд: відповідність сегменту впливає на довіру', () => {
  const S = fresh(); S.s.target = 'students';
  const t0 = S.trustM();
  S.setBrand('tone', 'fun'); S.setBrand('font', 'playful'); S.setBrand('position', 'students'); S.s.brand.logo = { q: .9, by: 'self' };
  assert.ok(S.trustM() > t0 + .15);
  S.setBrand('tone', 'formal'); S.setBrand('position', 'vague');
  assert.ok(S.brandFit() < .6);
});

test('бізнес-план: метрики марнославства й непідтверджені канали позначаються', () => {
  const S = fresh(); S.setCanvas('metrics', ['likes']); S.setCanvas('advantage', 'hard');
  const c = S.canvasCheck();
  assert.equal(c.metrics.s, 'bad'); assert.equal(c.advantage.s, 'bad');
  S.setCanvas('metrics', ['mrr', 'churn']); assert.equal(S.canvasCheck().metrics.s, 'ok');
  assert.equal(S.canvasFilled(), 2);
});

test('гроші закінчились: 2 тижні на порятунок, потім банкрутство', () => {
  const S = fresh(); S.s.cash = 1000; S.s.mkt.ads = 50000;
  S.endWeek(); assert.equal(S.s.over, null); assert.ok(S.s.inbox.some(m => /Гроші закінчилися/.test(m.title)));
  S.endWeek(); S.endWeek();
  assert.equal(S.s.over?.kind, 'bankrupt');
  assert.equal(S.endWeek(), null, 'після кінця гри тижні не йдуть');
});

test('відтворюваність: однакове зерно — однаковий результат', () => {
  const a = autoplay(newGame({ idea: 'english', seed: 42 }), 30), b = autoplay(newGame({ idea: 'english', seed: 42 }), 30);
  assert.deepEqual(a.s.history.map(h => h.cash), b.s.history.map(h => h.cash));
  const c = new Sim(JSON.parse(JSON.stringify(a.s)));
  assert.ok(okState(c.s)); c.endWeek(); assert.equal(c.s.week, 31);
});

test('баланс: розважливий засновник виживає, безрозсудний прогорає', () => {
  let alive = 0;
  for (const idea of Object.keys(IDEAS)) for (const seed of [1, 2, 3]) {
    const S = autoplay(newGame({ idea, seed }), WEEKS, smartWeek);
    if (S.s.over?.kind !== 'bankrupt') alive++;
    const R = autoplay(newGame({ idea, seed }), 30, recklessWeek);
    assert.equal(R.s.over?.kind, 'bankrupt', `безрозсудний на «${idea}» мав прогоріти`);
  }
  assert.ok(alive >= 10, `розважливий засновник вижив лише в ${alive} з 12 ігор`);
});

const CUSTOM = { name: 'Обмін книжками', kind: 'app', pitch: 'Застосунок для обміну підручниками між школярами поруч.', problem: 'пошук підручників',
  segments: [{ name: 'Школярі', arch: 'teens' }, { name: 'Шкільні бібліотеки', arch: 'schools' }],
  features: [{ name: 'Каталог книжок', size: 'm', core: true, segs: [0] }, { name: 'Чат обміну', size: 's', segs: [0] }, { name: 'Облік фонду', size: 'l', segs: [1] }],
  competitors: [{ name: 'Групи у Viber', segs: [0] }] };

test('власна ідея: опис учня стає грою з прихованою правдою ринку', () => {
  const S = newGame({ custom: CUSTOM, seed: 3 });
  assert.equal(S.s.idea, 'custom'); assert.ok(okState(S.s));
  assert.equal(S.I.t, 'Обмін книжками');
  assert.deepEqual(Object.keys(S.I.segments), ['s1', 's2']);
  assert.ok(S.I.segments.s2.b2b && S.I.segments.s2.requires.includes('security'), 'для організацій потрібен захист даних');
  for (const id of ['pay', 'stats', 'scale', 'onboard', 'security']) assert.ok(S.feature(id), `стандартна функція ${id}`);
  assert.ok(S.I.features.f1.core && S.I.features.f1.mine);
  assert.equal(S.I.competitors[0].t, 'Групи у Viber');
  assert.ok(S.s.inbox.some(m => /гіпотеза/.test(m.title)));
  // інтерв'ю працюють і підставляють проблему учня
  S.startInterview('s1'); S.ask('how'); S.ask('last'); S.ask('where'); S.finishInterview();
  assert.equal(S.s.know.s1.good, 1);
  assert.ok(S.qText({ t: 'Як ви зараз розв\'язуєте {problem}?' }).includes('пошук підручників'));
  // збережена гра відновлюється
  const T = new Sim(JSON.parse(JSON.stringify(S.s))); assert.equal(T.I.t, 'Обмін книжками');
  // повна гра ботом без помилок
  autoplay(T, WEEKS);
  assert.ok(T.s.over);
  const av = assumptionsVsReality(T.I); assert.equal(av.length, 3); assert.equal(av[0].rows.length, 2);
});

test('власна ідея: різне зерно — різний ринок, однакове — однаковий', () => {
  const a = newGame({ custom: CUSTOM, seed: 1 }), b = newGame({ custom: CUSTOM, seed: 1 }), c = newGame({ custom: CUSTOM, seed: 2 });
  assert.deepEqual(a.I.segments.s1.pain, b.I.segments.s1.pain);
  assert.notDeepEqual([a.I.segments.s1.pain, a.I.segments.s2.wtp], [c.I.segments.s1.pain, c.I.segments.s2.wtp]);
  const P = newGame({ custom: { ...CUSTOM, kind: 'hardware', unitCost: 350 }, seed: 4 });
  assert.equal(P.modelOf('s1'), 'device'); assert.equal(P.s.unitCost, 350);
  const N = newGame({ idea: 'plant', seed: 1 }); assert.equal(N.s.idea, 'plant', 'заготовлені ідеї працюють і далі');
});

test('аудит: витік даних не дублює функції в черзі розробки', () => {
  for (const idea of ['homework', 'english', 'plant']) {
    const S = newGame({ idea, seed: 3 }); S.s.product.launched = true;
    const ids = Object.keys(S.I.features); S.queue(ids[0]); S.queue(ids[1]);
    S.trigger('leak'); const e = S.s.inbox.find(m => m.ev === 'leak'); S.choose(e.id, 0);
    const q = S.s.product.queue; assert.equal(new Set(q).size, q.length, `${idea}: черга без дублікатів`);
    for (let i = 0; i < 12; i++) S.endWeek();
    assert.equal(new Set(S.s.product.built).size, S.s.product.built.length, `${idea}: кожна функція збудована один раз`);
  }
});

test('аудит: ринок насичується — клієнтів не більше, ніж є на ринку', () => {
  const S = fresh(); S.s.target = 'schools'; S.s.product.launched = true;
  S.s.users.schools.paid = Math.round(S.seg('schools').size * .4);
  assert.equal(S.saturation('schools'), 0, 'понад 35% ринку — нових клієнтів немає');
  assert.ok(S.tips().some(t => t.id === 'saturation'), 'наставниця радить розширюватися');
  S.s.hours.sales = 20; S.s.mkt.ads = 50000; S.endWeek();
  assert.equal(S.s.last.rec.seg.schools.visitors, 0);
});

test('аудит: разові справи забирають години лише одного тижня', () => {
  const S = fresh({ bg: 'design' }); S.s.hours.product = 20;
  const before = S.caps().dev; assert.ok(S.drawLogo() != null);
  assert.equal(S.s.hours.product, 20, 'план тижня не змінюється назавжди');
  assert.ok(S.caps().dev < before, 'але цього тижня на розробку менше часу');
  S.endWeek(); assert.equal(S.hoursNow().product, 20);
});

test('аудит: співзасновник і стажист без зарплати не втрачають мотивацію через зарплату', () => {
  const S = fresh(); S.s.team.push({ id: 'm1', name: 'Дмитро Савчук', role: 'dev', skill: 4, salary: 0, morale: 90, trait: 4, joined: 0, cofounder: true });
  S.s.cash = 5e6; for (let i = 0; i < 30; i++) S.endWeek();
  assert.ok(S.s.team.find(m => m.id === 'm1')?.morale >= 60);
});

test('аудит: зірване фриланс-замовлення з передоплатою — передоплату повертають', () => {
  const S = fresh(); S.refreshGigs(); const g = S.s.gigs[0]; S.takeGig(g.id, 'prepay');
  const got = S.s.myGigs[0].got; S.s.hours.freelance = 0;
  const cash = S.s.cash; for (let i = 0; i < 8 && S.s.myGigs.length; i++) S.endWeek();
  assert.ok(S.s.inbox.some(m => /скасовано/.test(m.title) && /повернути/.test(m.body)), 'лист про повернення передоплати');
  assert.ok(got > 0 && cash > 0);
});

test('файл: зберігається абсолютно все й відновлюється без втрат', () => {
  const S = newGame({ idea: 'booking', founder: 'Олена Коваль', group: '9-Б', company: 'Записатись', seed: 11 });
  autoplay(S, 30);
  S.setCanvas('problem', 'Майстри втрачають клієнтів'); S.setBrand('tone', 'friendly'); S.s.brand.persona = { name: 'Оксана, 38' };
  const ui = { view: 'finance', flTab: 'earn', q: 'CAC', pick: ['x'] };
  const file = JSON.parse(JSON.stringify(packGame(S, ui)));
  assert.equal(file.app, 'edvault-startup'); assert.equal(file.summary['Учень'], 'Олена Коваль'); assert.equal(file.summary['Клас або група'], '9-Б');
  const r = unpackGame(JSON.stringify(file));
  assert.ok(r.ok); assert.equal(r.edited, false);
  assert.deepEqual(r.state, JSON.parse(JSON.stringify(S.s)), 'стан — повністю');
  assert.deepEqual(r.ui, ui, 'і стан інтерфейсу');
  // продовження гри після відкриття дає той самий результат, що й без збереження
  const A = new Sim(r.state), B = new Sim(JSON.parse(JSON.stringify(S.s)));
  autoplay(A, 10); autoplay(B, 10);
  assert.deepEqual(A.s, B.s, 'випадковість теж збережено');
});

test('файл: ручні зміни, чужі й пошкоджені файли розпізнаються', () => {
  const S = fresh(); autoplay(S, 3);
  const f = packGame(S, {}); f.state.cash += 1e6;
  assert.equal(unpackGame(JSON.stringify(f)).edited, true);
  assert.equal(unpackGame('не json').ok, false);
  assert.equal(unpackGame('{"a":1}').ok, false);
  assert.equal(unpackGame(JSON.stringify({ app: 'інше', state: S.s })).ok, false);
  assert.equal(unpackGame(JSON.stringify({ ...packGame(S, {}), format: 99 })).ok, false);
  assert.ok(unpackGame('\uFEFF' + JSON.stringify(packGame(S, {}))).ok, 'файл із BOM (після блокнота)');
  assert.ok(unpackGame(JSON.stringify({ s: S.s, view: 'dash' })).ok, 'старий формат із localStorage');
  assert.equal(checksum('abc'), checksum('abc')); assert.notEqual(checksum('abc'), checksum('abd'));
});

test('файл: назва латиницею за офіційною транслітерацією', () => {
  assert.equal(translit('Олена Коваль'), 'Olena Koval'); assert.equal(translit('Юлія Згорська'), 'Yuliia Zghorska'); assert.equal(translit('Щастя'), 'Shchastia');
  const S = newGame({ founder: 'Олена Коваль', company: 'КнигоОбмін', seed: 1 }); S.s.week = 11;
  assert.equal(fileName(S), 'startup_KnyhoObmin_Olena-Koval_tyzhden-12.edvault');
});

test('журнал рішень записує дії учня', () => {
  const S = fresh(); S.register('fop'); S.setTarget('parents'); S.startInterview('parents'); S.ask('how'); S.finishInterview();
  S.setPrice('parents', 99); S.endWeek();
  const t = S.s.journal.map(j => j.t).join('\n');
  for (const re of [/Засновано компанію/, /Зареєстровано ФОП/, /Новий цільовий сегмент/, /Інтерв'ю з клієнтами: 1 \(Батьки — 1\)/, /Ціна для «Батьки»/]) assert.match(t, re);
  assert.ok(S.s.history[0].hours && S.s.history[0].price, 'тиждень зберігає план годин і ціни');
});

test('гроші форматуються по-людськи', () => {
  assert.equal(money(1500), '1 500 ₴'); assert.equal(money(45000), '45 тис. ₴'); assert.equal(money(2500000), '2,5 млн ₴'); assert.equal(money(-3000), '−3 000 ₴');
});

const loadExercises = () => Promise.all(['ex1', 'ex-need', 'ex-start', 'ex1b', 'ex-aud', 'ex-brand', 'ex2', 'ex3', 'ex3b', 'ex4', 'ex5', 'ex6', 'ex7', 'ex8', 'ex9', 'ex10'].map(m => import(`../startupsim/js/${m}.js`)));

test('шлях стартапу: десять етапів по черзі, розділи й вправи не дублюються, прогрес не відкочується', async () => {
  await loadExercises();
  const { STAGES, stageInfo, isOpen, unlock, syncStage, viewStage } = await import('../startupsim/js/stages.js');
  const { EX, exOf } = await import('../startupsim/js/ex-core.js');
  assert.equal(STAGES.length, 10);
  const S = fresh();
  let i = stageInfo(S);
  assert.equal(i.cur, 0); assert.equal(i.reached, 0);
  assert.ok(isOpen(S, 'customers') && isOpen(S, 'plan') && isOpen(S, 'product') && isOpen(S, 'dash'));
  assert.ok(!isOpen(S, 'brand') && !isOpen(S, 'investors') && !isOpen(S, 'ex-swot'));
  // кожен розділ належить рівно одному етапу
  const all = STAGES.flatMap(s => s.open);
  assert.equal(new Set(all).size, all.length);
  for (const v of ['dash', 'inbox', 'customers', 'plan', 'product', 'brand', 'marketing', 'promo', 'pricing', 'finance', 'payments', 'investors', 'invest', 'team', 'freelance', 'help', 'report']) assert.ok(all.includes(v), v);
  // кожна вправа згадана в етапі рівно один раз і лежить саме на своєму етапі
  const seen = new Map();
  STAGES.forEach((st, k) => [...st.req, ...st.opt].forEach(f => { const t = f(S); if (t?.ex) { assert.ok(!seen.has(t.ex), 'дубль ' + t.ex); seen.set(t.ex, k); assert.equal(EX[t.ex].stage, k, t.ex); } }));
  assert.equal(seen.size, Object.keys(EX).length, 'усі вправи доступні з етапів');
  for (const st of STAGES) assert.ok(exOf(st.i).length >= 4, st.t);
  // етап 1 → 2: потрібні всі обов'язкові справи
  const done = id => { (S.s.ex ||= { d: {}, done: {} }).done[id] = { w: 0, s: 2 }; };
  for (const id of ['niche', 'market', 'needs', 'mvp']) done(id);
  S.s.canvas = { problem: 'Учні не розуміють домашку', segment: S.s.target, uvp: 'Пояснення за п’ять хвилин', solution: ['photo'], channels: ['ads'] };
  i = syncStage(S);
  assert.equal(i.cur, 1); assert.ok(i.list[0].done);
  assert.ok(isOpen(S, 'brand') && !isOpen(S, 'pricing') && isOpen(S, 'ex-w5') && !isOpen(S, 'ex-swot'));
  // досягнутий етап лишається, навіть якщо справа знову не виконана
  delete S.s.ex.done.niche;
  i = stageInfo(S);
  assert.equal(i.cur, 0); assert.equal(i.reached, 1);
  assert.ok(isOpen(S, 'brand'));
  // ручне відкриття розділу наперед
  assert.ok(!isOpen(S, 'team'));
  unlock(S, 'team');
  assert.ok(isOpen(S, 'team'));
  assert.equal(viewStage('team'), 6); assert.equal(viewStage('ex-trading'), 8);
  // кожна справа має кнопку, що веде в існуючий розділ або вправу
  for (const st of i.list) for (const t of [...st.req, ...st.opt]) assert.ok(all.includes(t.go) || t.go.startsWith('ex-') && EX[t.go.slice(3)], t.t);
});

test('старе збереження з п’ятьма етапами: усе відкрите раніше лишається відкритим', async () => {
  await loadExercises();
  const { syncStage, isOpen } = await import('../startupsim/js/stages.js');
  const S = fresh(); S.s.week = 12; S.s.flags.stage = 2;
  syncStage(S);
  for (const v of ['product', 'brand', 'pricing', 'finance', 'payments', 'marketing', 'promo', 'freelance']) assert.ok(isOpen(S, v), v);
  assert.ok(!isOpen(S, 'invest') && !isOpen(S, 'team'));
  assert.equal(S.s.flags.st9, 0);
  const N = fresh(); syncStage(N);
  assert.ok(!isOpen(N, 'pricing') && !isOpen(N, 'freelance'), 'нова гра нічого не відкриває наперед');
});

test('своя ідея: товари й послуги, оцінки учня, місто чи країна, перевірка ідеї', async () => {
  const { makeCustomIdea, ideaCheck, marketVsGuess } = await import('../startupsim/js/custom.js');
  const base = { name: 'Свічки ручної роботи', problem: 'нудні подарунки', pitch: 'Свічки з ароматами на замовлення.',
    segments: [{ name: 'Студенти', arch: 'students', size: 20000, price: 250 }, { name: 'Кав\'ярні', arch: 'smb' }],
    features: [{ name: 'Аромати', size: 's', core: true, segs: [0] }, { name: 'Гравіювання', size: 'm', segs: [0, 1] }, { name: 'Доставка', size: 's', segs: [1] }],
    competitors: [{ name: 'Маркетплейс', price: 300, weak: 'Однакові свічки', segs: [0] }] };
  const G = makeCustomIdea({ ...base, kind: 'goods', unitCost: 80, batchMin: 30, leadTime: 2, scope: 'city' }, 3);
  assert.equal(G.kind, 'hardware'); assert.equal(G.sub, 'goods');
  assert.deepEqual([G.unitCost, G.batchMin, G.leadTime], [80, 30, 2]);
  assert.equal(G.uw[0], 'товар');
  const s1 = G.segments.s1;
  assert.ok(s1.size <= 20000 * .9 + 100 && s1.size >= 20000 * .3 - 100, 'розмір від оцінки учня, зазвичай менший');
  assert.equal(s1.guess.price, 250);
  assert.match(s1.solutions[3], /Маркетплейс.*однакові свічки/);
  // місто менше за країну, якщо учень не оцінив розмір
  const city = makeCustomIdea({ ...base, kind: 'app', scope: 'city' }, 9).segments.s2.size, country = makeCustomIdea({ ...base, kind: 'app', scope: 'country' }, 9).segments.s2.size;
  assert.ok(city < country / 5);
  assert.equal(marketVsGuess(G).length, 1);
  // перевірка ідеї знаходить типові помилки
  const bad = ideaCheck({ problem: 'немає застосунку для свічок', segments: [{ name: 'Усі', arch: 'adults', price: 5000 }], features: [{ name: 'a', size: 'l' }, { name: 'b', size: 'l' }, { name: 'c', size: 'l' }], competitors: [] });
  assert.ok(bad.filter(x => x.lvl === 'warn').length >= 5);
  assert.ok(ideaCheck(base).filter(x => x.lvl === 'warn').length <= 1);
  // гра з товарами й з послугою проходить без помилок: ціни, склад, гроші — скінченні числа
  for (const kind of ['goods', 'service', 'hardware', 'saas']) {
    const S = newGame({ founder: 'Т', company: 'Т', seed: 4, custom: { ...base, kind, unitCost: 80, scope: 'region' } });
    assert.equal(S.s.price.s1, 250, 'стартова ціна — оцінка учня');
    autoplay(S, 40);
    assert.ok(Number.isFinite(S.s.cash) && Number.isFinite(S.mrr()), kind);
    if (kind === 'goods') assert.match(S.s.journal.map(j => j.t).join(' '), /товар/);
  }
});


test('інтерв’ю без жодного запитання не зараховується, а проведене потрапляє в архів', () => {
  const S = fresh(); S.s.hours.customers = 12;
  const k = S.segIds[0];
  assert.ok(S.startInterview(k)); assert.equal(S.s.talks, 1);
  S.finishInterview();
  assert.equal(S.s.talks, 0, 'час повернуто');
  assert.equal(S.s.know[k].n, 0);
  assert.equal((S.s.interviews || []).length, 0);
  S.startInterview(k); S.ask('last'); S.finishInterview();
  assert.equal(S.s.know[k].n, 1); assert.equal(S.s.talks, 1);
  assert.equal(S.s.interviews.length, 1);
  assert.equal(S.s.interviews[0].log.length, 1);
  assert.ok(okState(S.s));
});


test('власний формат файлу .edvault: не JSON, читабельна шапка, відкривається назад, зміни видно', () => {
  const S = fresh(); S.s.cash = 123456;
  const txt = serializeGame(S, { view: 'dash' });
  assert.match(txt, /^EDVAULT-STARTUP 1\n/);
  assert.throws(() => JSON.parse(txt), 'це не JSON');
  assert.match(txt, /# Гроші: /, 'підсумок можна прочитати в блокноті');
  const r = unpackGame(txt);
  assert.ok(r.ok); assert.equal(r.state.cash, 123456); assert.equal(r.edited, false); assert.equal(r.ui.view, 'dash');
  assert.ok(unpackGame(txt.replace(/\n/g, '\r\n')).ok, 'переноси рядків Windows');
  assert.ok(unpackGame(JSON.stringify(packGame(S, {}))).ok, 'старі файли .json відкриваються');
  const lines = txt.split('\n'), k = lines.indexOf('DATA') + 1, broken = [...lines]; broken[k] = broken[k].slice(0, -3) + 'AAA';
  assert.equal(unpackGame(broken.join('\n')).ok, false, 'змінені дані не відкриваються');
  assert.equal(unpackGame('EDVAULT-STARTUP 1\nDATA\n!!!\nEND').ok, false);
});

test('усі події (і нові) створюють лист, а кожен варіант виконується без помилок для всіх ідей', async () => {
  const { EVENTS } = await import('../startupsim/js/sim.js');
  assert.ok(Object.keys(EVENTS).length >= 24);
  for (const idea of ['homework', 'plant', 'english', 'booking']) {
    for (const id of Object.keys(EVENTS)) {
      const ev = EVENTS[id]; if (!ev.make) continue;
      const n = ev.choices ? ev.choices(newGame({ idea, seed: 5 })).length : 1;
      for (let ci = 0; ci < n; ci++) {
        const S = newGame({ idea, seed: 5 });
        S.s.cash = 400000; S.s.week = 30; S.s.product.launched = true; S.s.company.form = 'fop';
        S.s.team.push({ id: 'm1', name: 'А', role: 'dev', skill: 3, salary: 20000, morale: 40, joined: 1 }, { id: 'm2', name: 'Б', role: 'mkt', skill: 3, salary: 20000, morale: 70, joined: 1 });
        S.trigger(id);
        const mail = S.s.inbox.find(m => m.ev === id); assert.ok(mail, `${idea}/${id}: немає листа`);
        if (mail.choices) { const res = S.choose(mail.id, ci); assert.equal(typeof res, 'string', `${idea}/${id}/${ci}`); }
        assert.ok(Number.isFinite(S.s.cash), `${idea}/${id}/${ci}: гроші не число`);
      }
    }
  }
});

test('живий офіс: головна симуляції малюється для всіх ідей і станів без порожніх значень', async () => {
  const { liveHome, liveScene, liveState, forecast, TICKS } = await import('../startupsim/js/live.js');
  const BADX = /undefined|NaN|\[object|Infinity/;
  for (const idea of ['homework', 'plant', 'english', 'booking']) {
    const S = newGame({ idea, seed: 9 }), ui = {};
    assert.match(liveHome(S, ui), /lv-scene/, `${idea}: сцена до запуску`);
    for (let w = 0; w < 14; w++) {
      smartWeek(S); for (const m of S.s.inbox) if (m.choices && m.chosen == null) S.choose(m.id, 0);
      const html = liveHome(S, ui); assert.doesNotMatch(html.replace(/<style[\s\S]*?<\/style>/g, ''), BADX, `${idea}, тиждень ${w}`);
    }
    for (const t of [0, 1, 6, TICKS - 1]) assert.doesNotMatch(liveScene(S), BADX);
    assert.ok(Number.isFinite(forecast(S, 4).cash));
    S.s.team.push({ id: 'z', name: 'Анна Мельник', role: 'support', skill: 2, salary: 20000, morale: 70, joined: 0, fem: true }, { id: 'y', name: 'Іван', role: 'sales', skill: 2, salary: 20000, morale: 70, joined: 0 }, { id: 'x', name: 'Ольга', role: 'design', skill: 2, salary: 20000, morale: 70, joined: 0 }, { id: 'w', name: 'Петро', role: 'mkt', skill: 2, salary: 20000, morale: 70, joined: 0 });
    assert.match(liveScene(S), /data-people="[5-9]"|data-people="\d\d/, `${idea}: більше чотирьох людей у підписі`);
    assert.match(liveScene(S), /data-b="hq,app,dev,mkt,sup"|data-b="hq,app/, `${idea}: будівлі за станом`);
  }
});

test('місії міста: прогрес без порожніх значень, старі збереження не сипляться повідомленнями, виконане відзначається', async () => {
  const { MISSIONS, missionState, newlyDone, missionsCard } = await import('../startupsim/js/missions.js');
  for (const idea of ['homework', 'plant', 'english', 'booking']) {
    const S = newGame({ idea, seed: 4 });
    assert.equal(missionState(S).length, MISSIONS.filter(m => !m[4]).length, 'онлайн: без фізичних місій');
    S.s.flags.format = 'physical'; assert.equal(missionState(S).length, MISSIONS.length, 'фізичний: усі місії'); delete S.s.flags.format;
    assert.doesNotMatch(missionsCard(S), /undefined|NaN|Infinity|\[object/, idea);
    S.s.product.launched = true; for (let w = 0; w < 8; w++) smartWeek(S);
    assert.equal(newlyDone(S).length, 0, `${idea}: перший виклик у вже розпочатій грі мовчить`);
    assert.ok(Object.keys(S.s.flags.missions).length >= 1, idea);
    S.s.team.push({ id: 't1', name: 'Аня', role: 'dev', skill: 2, salary: 30000, morale: 70, joined: 0 });
    const nd = newlyDone(S); assert.ok(nd.some(m => m.id === 'team1') || S.s.flags.missions.team1, `${idea}: місія команди`);
    assert.equal(newlyDone(S).length, 0, 'повторно не відзначається');
  }
});

test('фізичний формат: локація, години й запас впливають на гроші, замовлення працюють, нічого не ламається для всіх ідей', async () => {
  const P = await import('../startupsim/js/physical.js');
  for (const idea of ['homework', 'plant', 'english', 'booking']) {
    const S = newGame({ idea, seed: 8 }); S.s.product.launched = true; S.s.flags.format = 'physical';
    for (let w = 0; w < 6; w++) { smartWeek(S); const r = P.physicalWeek(S); assert.ok(r, idea); assert.ok(Number.isFinite(S.s.cash), `${idea}: гроші`); assert.ok(r.stock >= 0, `${idea}: запас не від'ємний`); }
    // шлях: поліпшення локації змінює оренду й потік
    P.setLoc(S, 'mall'); assert.ok(P.rentNow(S) >= P.LOC.mall.min && P.trafficNow(S) > 1.1);
    P.setLoc(S, 'home'); assert.ok(P.trafficNow(S) <= 1 && P.trafficNow(S) < P.LOC.mall.traffic);
    const c0 = S.s.cash, st0 = P.phys(S).stock, n1 = P.orderSizes(S)[0], o = P.order(S, n1);
    if (P.ownStock(S)) { assert.equal(o.ok, true); assert.ok(S.s.cash < c0, 'закупівля коштує'); assert.equal(P.phys(S).incoming, n1);
      S.s.cash = 10; assert.equal(P.order(S, P.orderSizes(S)[2]).ok, false, 'без грошей не замовити'); }
    else assert.equal(o.ok, false, 'пристрої мають свій склад');
    S.s.cash = 500000;
    for (let n = 2; n <= P.MAX_SHOPS; n++) {
      const before = S.s.cash, price = P.secondCost(S), flow = P.trafficNow(S);
      assert.equal(P.openSecond(S).ok, true); assert.equal(P.phys(S).points, n);
      assert.equal(S.s.cash, before - price); assert.ok(P.trafficNow(S) > flow);
    }
    const balance = S.s.cash; assert.equal(P.openSecond(S).ok, false); assert.equal(S.s.cash, balance);
    assert.ok(st0 >= 0);
  }
  // без запасу покупки втрачаються
  const S = newGame({ idea: 'homework', seed: 3 }); S.s.product.launched = true; for (let w = 0; w < 5; w++) smartWeek(S);
  P.phys(S).stock = 0; P.phys(S).incoming = 0; smartWeek(S); const r = P.physicalWeek(S); assert.ok(r.lost >= 0 && r.sold === 0, 'порожній склад: нічого не продано');
});

test('кризи: кожна подія гри має характер, а місто знає свій настрій', async () => {
  const { CR, crisisOf, activeCrises, cityMood, survived } = await import('../startupsim/js/crises.js');
  const { EVENTS } = await import('../startupsim/js/sim.js');
  if (EVENTS) for (const id of Object.keys(EVENTS)) if (!['form', 'burnout'].includes(id)) assert.ok(CR[id], `подія «${id}» без характеру в crises.js`);
  const S = newGame({ idea: 'homework', seed: 5 }); S.s.product.launched = true;
  assert.equal(cityMood(S), '');
  S.trigger('competitor'); assert.equal(cityMood(S), 'bad'); assert.equal(activeCrises(S)[0].at, 'rival');
  const m = S.s.inbox.find(x => x.ev === 'competitor'); S.choose(m.id, 0); assert.equal(cityMood(S), ''); assert.equal(survived(S), 1);
  S.trigger('viral'); assert.equal(cityMood(S), 'good'); assert.equal(crisisOf({ ev: 'nope' }).t, 'Лист');
});

test('події фізичного формату: приходять лише фізичним, кожен вибір виконується для всіх ідей, умови діють і спливають', async () => {
  const { EVENTS } = await import('../startupsim/js/sim.js'); const P = await import('../startupsim/js/physical.js');
  const ids = ['roadwork', 'holiday', 'inspection', 'supplierRise', 'breakdown', 'rivalShop'];
  for (const idea of ['homework', 'plant', 'english', 'booking']) {
    for (const id of ids) {
      const S = newGame({ idea, seed: 6 }); S.s.product.launched = true; S.s.week = 20; S.s.cash = 300000; S.s.history.push({ week: 19, rev: 20000, cost: 5000, cash: 1, users: 1, paid: 1 });
      assert.equal(!!EVENTS[id].when(S), false, `${idea}/${id}: онлайн-гравцеві не приходить`);
      S.s.flags.format = 'physical'; P.phys(S);
      if (!(id === 'supplierRise' && idea === 'plant')) assert.equal(!!EVENTS[id].when(S), true, `${idea}/${id}: фізичному приходить`);
      for (let c = 0; c < EVENTS[id].choices(S, {}).length; c++) {
        const T = newGame({ idea, seed: 6 }); T.s.product.launched = true; T.s.week = 20; T.s.cash = 300000; T.s.flags.format = 'physical'; T.s.history.push({ week: 19, rev: 20000, cost: 5000, cash: 1, users: 1, paid: 1 }); P.phys(T);
        T.trigger(id); const m = T.s.inbox.find(x => x.ev === id); assert.ok(m && m.choices.length >= 2, `${idea}/${id}`);
        T.choose(m.id, c); assert.ok(Number.isFinite(T.s.cash), `${idea}/${id}/${c}: гроші`);
      }
    }
  }
  const S = newGame({ idea: 'homework', seed: 2 }); S.s.flags.format = 'physical'; S.s.week = 10; const t0 = P.trafficNow(S);
  P.addMod(S, { traffic: .5, until: 11, t: 'тест' }); assert.ok(P.trafficNow(S) < t0 * .6, 'умова знижує потік'); S.s.week = 12; assert.equal(P.trafficNow(S), t0, 'через тиждень спливає');
});

test('філії: суми за тиждень збігаються з мережею, нові точки не змінюють попередній звіт', async () => {
  const {shopResults,physicalWeek,openSecond,MAX_SHOPS} = await import('../startupsim/js/physical.js');
  const {demo,plan} = await import('../startupsim/js/teacher.js');
  assert.deepEqual(shopResults({rev:10,cost:1}), []);
  for (const idea of ['plant','homework']) {
    const S = idea === 'plant' ? demo('physical') : fresh({idea});
    S.s.flags.format = 'physical';
    S.s.flags.simStarted = true;
    for (let i=0;i<32;i++) {
      plan(S); S.endWeek(physicalWeek);
      const w = S.s.history.at(-1), rows = shopResults(w);
      const sum = key => rows.reduce((total,r) => total+r[key],0);
      assert.equal(rows.length,S.s.phys.points);
      assert.equal(sum('revenue'),w.rev);
      assert.equal(sum('cost'),w.cost);
      assert.equal(sum('profit'),w.rev-w.cost);
      assert.equal(sum('sales'),w.shopSales ?? w.units);
      assert.equal(sum('clients'),(w.shopBuyers ?? w.shopSales)+w.shopMissed);
      assert.equal(sum('demo'),w.pilotFee || 0);
      if (i===4) {
        S.s.cash = 10000000;
        while (S.s.phys.points<MAX_SHOPS) assert.ok(openSecond(S).ok);
        assert.deepEqual(shopResults(w),rows);
      }
    }
  }
});

test('викуп компаній: оплата один раз, зниження конкуренції та відновлення з файлу', async () => {
  const {cityPlan} = await import('../startupsim/js/city.js');
  const {rivalSites, tileWhy, phys} = await import('../startupsim/js/physical.js');
  for (const idea of ['plant','homework','english','booking']) {
    const S = fresh({idea});
    S.s.flags.format = idea==='plant'?'physical':'online';
    const list = S.rivals();
    assert.equal(list.length,3);
    assert.equal(cityPlan(S).filter(x=>x.k==='rival').length,3);
    S.s.cash = 0;
    assert.equal(S.buyRival(1), false);
    assert.equal(S.dealBonus(),0);
    S.s.cash = 120000;
    assert.equal(S.buyRival(999),false);
    for (const c of list) {
      const before = S.s.cash, pressure = S.compOf(S.s.target);
      assert.equal(S.buyRival(c.id),true);
      assert.equal(S.buyRival(c.id),false);
      assert.equal(S.s.cash,before-c.cost);
      assert.ok(Math.abs(S.compOf(S.s.target)-(pressure-c.weight))<1e-8);
    }
    const restored = new Sim(unpackGame(serializeGame(S)).state);
    assert.equal(restored.dealBonus(),.18);
    assert.equal(cityPlan(restored).filter(x=>x.owned).length,3);
    assert.equal(restored.buyRival(2),false);
    if (idea==='plant') {
      for (const site of rivalSites(S)) assert.ok(tileWhy(S,...site));
      phys(S).build = {items:[{i:7,j:0,t:'ad',id:1,lvl:1}]};
      assert.ok(!rivalSites(S).some(([i,j])=>i===7 && j===0));
    }
  }
});
