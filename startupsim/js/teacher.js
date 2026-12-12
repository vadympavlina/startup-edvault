// Автопілот користується тими самими діями, що й гравець. Тиждень закриває app.weekCore.
import { Sim, money, newGame } from './sim.js';
import { applyWeekPlan, upgradeAdvice } from './bpanel.js';
import { cityStory } from './live.js';
import { order, orderSizes, phys, setLoc, setOpen, setSup, unitCost } from './physical.js';
import { esc } from './ui.js';
import { icon } from './icons.js';

export function demo(format) {
  const shop = format === 'physical';
  const S = newGame({idea:shop?'plant':'homework', company:shop?'Зелена крамниця':'Знайка', founder:'Викладач', sym:shop?'leaf':'spark'});
  S.s.flags.format = format;
  return S;
}

// Порівнюємо наслідки відповідей на окремих копіях. Не продаємо бізнес під час показу.
function answer(S, letter) {
  let best = -Infinity, pick = -1;
  for (let i = 0; i < letter.choices.length; i++) {
    const trial = new Sim(structuredClone(S.s));
    if (trial.choose(letter.id,i) == null || trial.s.over) continue;
    const s = trial.s;
    const score = s.cash + 4 * trial.mrr() + 120 * s.product.quality - 180 * s.product.bugs
      + 40 * s.founder.energy + 10000 * trial.appeal() + 5000 * s.brand.aware;
    if (score > best) { best = score; pick = i; }
  }
  if (pick < 0) return '';
  S.choose(letter.id,pick);
  return 'Лист «' + letter.title + '» — ' + letter.choices[pick];
}

function supply(S, notes) {
  const s = S.s, shop = s.flags.format === 'physical';
  if (shop) {
    const p = phys(S);
    if (p.loc !== 'home' && S.lastRev() < S.lastCost() * 1.4) {
      setLoc(S,'home'); notes.push('Дешевша оренда у спальному районі');
    }
    if (p.open !== 'std' && (s.founder.energy < 50 || S.lastRev() <= S.lastCost())) {
      setOpen(S,'std'); notes.push('Коротша зміна для економії');
    }
  }
  if (S.I.kind === 'hardware') {
    const recent = s.history.slice(-4);
    const demand = Math.max(1,...recent.map(w=>w.units || 0));
    const available = s.stock.units + s.stock.orders.reduce((n,x)=>n+x.n,0);
    const target = Math.max(S.I.batchMin, demand * (S.I.leadTime+2));
    if (available >= target) return;
    const affordable = Math.floor(Math.max(0,s.cash - 3*S.fixedCosts()) / Math.max(1,s.unitCost));
    const n = Math.min(affordable,Math.max(S.I.batchMin,target-available));
    if (n >= S.I.batchMin && S.orderBatch(n)) notes.push('Замовлено '+n+' шт. з урахуванням часу доставки');
  } else if (shop) {
    const p = phys(S);
    setSup(S,'good');
    const sizes = orderSizes(S), need = sizes[0] + (p.last?.lost || 0) - p.stock - p.incoming;
    if (need <= 0) return;
    const options = sizes.filter(n=>n*unitCost(S,p.sup) <= s.cash - 2*S.fixedCosts());
    const n = options.find(n=>n>=need) || options.at(-1);
    if (n && order(S,n).ok) notes.push('Поповнення складу на '+n+' шт.');
  }
}

export function plan(S) {
  const s = S.s, notes = [], k = s.target;
  if (s.over) return notes;
  for (const m of [...s.inbox]) {
    if (!m.choices || m.chosen != null || m.until < s.week) continue;
    const result = answer(S,m);
    if (result) notes.push(result);
  }
  if (S.startPilot()) notes.push('Перше замовлення дає оплату за чотири тижні демонстрації');
  if (S.canLaunch()) S.launch();
  if (s.company.form === 'none' && S.register('fop')) notes.push('Оформлено ФОП для приймання оплат');
  if (S.modelOf(k) === 'free') {
    const paid = S.I.models.find(m=>m!=='free' && m!=='b2b');
    if (paid) { S.setModel(paid); notes.push('Увімкнено платну модель'); }
  }
  const hardware = S.I.kind === 'hardware', last = s.history.at(-1);
  const loss = last && last.rev < last.cost;
  const price = Math.max(hardware ? Math.ceil(s.unitCost*1.45) : 1,
    Math.round(S.seg().wtp * (hardware ? .94 : .82) / (hardware ? S.seg().units || 1 : 1)));
  if (s.price[k] !== price) {
    S.setPrice(k,price);
    notes.push('Ціна з урахуванням попиту — '+money(price));
  }
  const ads = !hardware && !loss && s.cash > 10*S.fixedCosts() && last?.rev > 5000 ? Math.min(1200,Math.round(last.rev*.05)) : 0;
  if (s.mkt.ads !== ads || s.mkt.bloggers || s.mkt.events || s.mkt.referral) {
    for (const ch of ['bloggers','events','referral']) S.setBudget(ch,0);
    S.setBudget('ads',ads);
    notes.push(ads ? 'На рекламу до 5% виручки — '+money(ads) : 'Платну рекламу вимкнено для економії');
  }
  const p = s.product;
  if (!p.queue.length) {
    const ids = Object.keys(S.I.features).filter(id=>!S.has(id) && (!S.feature(id).cogs || S.missingReq().includes(id) || S.feature(id).pay));
    const next = upgradeAdvice(S,ids);
    if (next) { S.queue(next.id); notes.push('У розробці «'+S.feature(next.id).t+'»'); }
  }
  supply(S,notes);
  const tired = s.founder.energy < 45, build = p.queue.length && (!S.reqOk() || !S.hasFlag('pay'));
  const story = cityStory(S);
  if (story && !story.picked) {
    const prefer = tired ? 'rest' : p.quality < 90 ? 'quality' : 'crowd';
    const gift = story.options.find(o=>o.key===prefer) || story.options.find(o=>o.key==='crowd') || story.options[0];
    S.takeStory(gift.key,gift.label);
  }
  S.chooseBoost(tired ? 'rest' : build ? 'build' : 'crowd');
  applyWeekPlan(S,tired ? 'rest' : build ? 'make' : 'reach');
  notes.push(tired ? 'Більше відпочинку для відновлення сил' : build ? 'Більше годин на потрібні клієнтам функції' : 'Більше часу на дописи й продажі');
  return notes;
}

export function panel(S,active,notes) {
  const s = S.s, last = s.history.at(-1), profit = last && last.rev-last.cost;
  return `<section class="coach" aria-label="Демонстрація викладача">
    <div class="coach-title"><b>${icon('rocket',18)} ${s.over?'Гру завершено':active?'Автопілот працює':'Режим викладача'}</b><small>Без збереження · ${s.flags.format==='physical'?'Фізичний бізнес':'Онлайн-бізнес'}</small></div>
    <div class="coach-info" aria-live="polite">${last?`<b>Тиждень ${last.week+1} · ${profit<0?'Збиток':'Прибуток'} ${money(Math.abs(profit))}</b>`:'<b>Мета — прибуткові продажі</b>'}
    <p>${notes.length?notes.map(esc).join(' · '):s.over?'Відкрийте звіт або почніть нову гру.':'Автопілот керує продуктом, ціною, запасами й витратами. Можна зупинити його та грати самостійно.'}</p></div>
    <div class="coach-buttons">${s.over?'<button class="btn" data-act="go" data-to="report">Звіт</button><button class="btn primary" data-act="newGame">Нова гра</button>':`
    <button class="btn primary" data-act="autoPlay">${icon(active?'pause':'play',16)}${active?'Пауза':'Автопілот'}</button>
    <button class="btn" data-act="autoStep">+1 тиждень</button>`}</div></section>`;
}

export function welcome() {
  return `<section class="teacher-start">
    <header><b>${icon('rocket',20)} Режим викладача</b><h1>Бізнес на автопілоті</h1>
    <p>Покажіть класу, як бізнес заробляє гроші. Автопілот сам приймає рішення, а ви можете поставити гру на паузу й обговорити результат.</p></header>
    <div class="demo-choices">
    <button data-demo="online">${icon('laptop',34)}<b>Онлайн-бізнес</b>«Знайка» допомагає з домашніми завданнями.<strong>Запустити автопілот →</strong></button>
    <button data-demo="physical">${icon('building',34)}<b>Фізичний бізнес</b>«Зелена крамниця» продає розумні горщики.<strong>Запустити автопілот →</strong></button>
    </div><footer><button class="btn" data-act="openFile">${icon('open',18)} Відкрити файл .edvault</button>
    <small>Зміни діють лише до оновлення сторінки. Файл і прогрес учня залишаться без змін.</small></footer></section>`;
}
