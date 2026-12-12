// Автопілот користується тими самими діями, що й гравець. Тиждень закриває app.weekCore.
import { Sim, newGame } from './sim.js';
import { applyWeekPlan, upgradeAdvice } from './bpanel.js';
import { cityStory } from './live.js';
import { canExpand, extraRent, openSecond, secondCost, order, orderSizes, phys, setLoc, setOpen, setSup, unitCost } from './physical.js';
import { esc, modal } from './ui.js';
import { icon } from './icons.js';

const amount = n => Math.round(n).toLocaleString('uk-UA') + ' ₴';
const step = (what, why) => ({what,why});

export function demo(format) {
  const shop = format === 'physical';
  const S = newGame({idea:shop?'plant':'homework', company:shop?'Зелена крамниця':'Знайка', founder:'Викладач', sym:shop?'leaf':'spark'});
  S.s.flags.format = format;
  return S;
}

// Порівнюємо наслідки відповідей на окремих копіях. Не продаємо бізнес під час показу.
function answer(S, letter) {
  let best = -Infinity, pick = -1, reason = "";
  for (let i = 0; i < letter.choices.length; i++) {
    const trial = new Sim(structuredClone(S.s));
    if (trial.choose(letter.id,i) == null || trial.s.over) continue;
    const s = trial.s;
    const score = s.cash + 4 * trial.mrr() + 120 * s.product.quality - 180 * s.product.bugs
      + 40 * s.founder.energy + 10000 * trial.appeal() + 5000 * s.brand.aware;
    if (score > best) {
      best = score; pick = i;
      const gains = [
        [s.cash-S.s.cash,'Цей варіант додає грошей на рахунок.'],
        [4*(trial.mrr()-S.mrr()),'Платні клієнти принесуть більше виручки.'],
        [120*(s.product.quality-S.s.product.quality),'Краща якість допоможе втримати клієнтів.'],
        [180*(S.s.product.bugs-s.product.bugs),'Менше помилок допоможе втримати клієнтів.'],
        [40*(s.founder.energy-S.s.founder.energy),'Більше сил допоможе працювати над продуктом.'],
        [10000*(trial.appeal()-S.appeal()),'Продукт стане привабливішим для клієнтів.'],
        [5000*(s.brand.aware-S.s.brand.aware),'Більше людей дізнаються про нас.']
      ].sort((a,b)=>b[0]-a[0]);
      reason = gains[0][0]>0 ? gains[0][1] : 'Порівнюю витрати, якість і сили команди. Цей варіант має найкращу загальну оцінку серед тих, що дозволяють продовжити гру.';
    }
  }
  if (pick < 0) return '';
  const result = S.choose(letter.id,pick);
  return step('Лист «' + letter.title + '» — ' + letter.choices[pick], reason + (result ? ' ' + result : ''));
}

function supply(S, notes) {
  const s = S.s, shop = s.flags.format === 'physical';
  if (shop) {
    const p = phys(S);
    if (p.loc !== 'home' && S.lastRev() < S.lastCost() * 1.4) {
      setLoc(S,'home'); notes.push(step('Переношу магазин у спальний район','Виручка замала для дорогої оренди. Тут щотижня платитимемо менше.'));
    }
    if (p.open !== 'std' && (s.founder.energy < 50 || S.lastRev() <= S.lastCost())) {
      setOpen(S,'std'); notes.push(step('Скорочую зміну','Так витрачаємо менше грошей і сил на довгі години роботи.'));
    }
  }
  if (S.I.kind === 'hardware') {
    const recent = s.history.slice(-4);
    const demand = Math.max(1,...recent.map(w=>w.units || 0));
    const available = s.stock.units + s.stock.orders.reduce((n,x)=>n+x.n,0);
    const target = Math.max(S.I.batchMin, demand * (S.I.leadTime+2));
    if (available >= target) {
      notes.push(step('Не купую зайвий товар','На складі й у дорозі вже '+available+' шт. Цього має вистачити до наступної поставки.'));
      return;
    }
    const affordable = Math.floor(Math.max(0,s.cash - 3*S.fixedCosts()) / Math.max(1,s.unitCost));
    const n = Math.min(affordable,Math.max(S.I.batchMin,target-available));
    if (n >= S.I.batchMin && S.orderBatch(n)) notes.push(step('Замовляю '+n+' шт. за '+amount(n*s.unitCost),'На складі й у дорозі '+available+' шт. Доставка займає кілька тижнів, тому замовляю заздалегідь. Витрати бачимо зараз, виручку отримаємо після продажу.'));
    else notes.push(step('Відкладаю закупівлю','Для мінімальної партії потрібно '+amount(S.I.batchMin*s.unitCost)+'. Залишаю запас на обов’язкові витрати.'));
  } else if (shop) {
    const p = phys(S);
    if (p.sup !== 'good') {
      setSup(S,'good');
      notes.push(step('Обираю надійного постачальника','Менше затримок і браку означає менше втрачених покупок.'));
    }
    const sizes = orderSizes(S), need = sizes[0] + (p.last?.lost || 0) - p.stock - p.incoming;
    if (need <= 0) {
      notes.push(step('Залишаю гроші на рахунку','Запасу товару й поставок у дорозі вистачає за поточного попиту.'));
      return;
    }
    const options = sizes.filter(n=>n*unitCost(S,p.sup) <= s.cash - 2*S.fixedCosts());
    const n = options.find(n=>n>=need) || options.at(-1);
    if (n && order(S,n).ok) notes.push(step('Поповнюю склад на '+n+' шт.','Орієнтуюся на минулі продажі й на покупки, для яких не вистачило товару.'));
    else notes.push(step('Відкладаю закупівлю','Після закупівлі може не вистачити грошей на обов’язкові платежі.'));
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
  if (S.startPilot()) notes.push(step('Приймаю перше замовлення','За показ продукту платитимуть чотири тижні. За цей час важливо знайти постійних покупців.'));
  if (S.canLaunch() && S.launch()) notes.push(step('Запускаю продукт','Перша версія готова. Тепер клієнти можуть її спробувати.'));
  if (s.company.form === 'none' && S.register('fop')) notes.push(step('Оформлюю ФОП','У грі без реєстрації клієнти не зможуть заплатити за продукт.'));
  if (S.modelOf(k) === 'free') {
    const paid = S.I.models.find(m=>m!=='free' && m!=='b2b');
    if (paid) { S.setModel(paid); notes.push(step('Вмикаю платну модель','Тепер частина користувачів зможе платити за продукт і покривати витрати.')); }
  }
  const hardware = S.I.kind === 'hardware', last = s.history.at(-1);
  const loss = last && last.rev < last.cost;
  const price = Math.max(hardware ? Math.ceil(s.unitCost*1.45) : 1,
    Math.round(S.seg().wtp * (hardware ? .94 : .82) / (hardware ? S.seg().units || 1 : 1)));
  if (s.price[k] !== price) {
    S.setPrice(k,price);
    notes.push(step('Ставлю ціну '+amount(price),hardware ? 'Одна одиниця коштує нам '+amount(s.unitCost)+'. Різниця в '+amount(price-s.unitCost)+' допоможе покрити інші витрати.' : 'Залишаю ціну нижчою за суму, яку клієнти готові платити. Так легше отримати перші продажі.'));
  }
  const ads = !hardware && !loss && s.cash > 10*S.fixedCosts() && last?.rev > 5000 ? Math.min(1200,Math.round(last.rev*.05)) : 0;
  if (s.mkt.ads !== ads || s.mkt.bloggers || s.mkt.events || s.mkt.referral) {
    for (const ch of ['bloggers','events','referral']) S.setBudget(ch,0);
    S.setBudget('ads',ads);
    notes.push(ads ? step('Виділяю на рекламу '+amount(ads),'Минулого тижня отримали '+amount(last.rev)+'. Беру близько 5% цієї суми, але не більше 1 200 ₴, щоб лишити гроші на інші витрати.') : step('Вимикаю платну рекламу','Зберігаю гроші на рахунки. Шукатиму клієнтів через власні дописи.'));
  }
  const p = s.product;
  if (!p.queue.length) {
    const ids = Object.keys(S.I.features).filter(id=>!S.has(id) && (!S.feature(id).cogs || S.missingReq().includes(id) || S.feature(id).pay));
    const next = upgradeAdvice(S,ids);
    if (next) { S.queue(next.id); notes.push(step('Додаю в розробку «'+S.feature(next.id).t.replace(/^«|»$/g,'')+'»', next.why)); }
  }
  supply(S,notes);
  if (s.flags.format === 'physical' && canExpand(S)) {
    const cost = secondCost(S), rent = extraRent(S);
    if (openSecond(S).ok) notes.push(step('Відкриваю магазин №'+phys(S).points+' за '+amount(cost),
      'За останні 4 тижні ми в плюсі. Нова точка привабить більше людей. Витрати зростуть на '+amount(rent)+' за тиждень. Після відкриття залишиться запас грошей на два тижні.'));
  }
  const deal = s.phys?.openedAt === s.week ? null : S.suggestedDeal();
  if (deal && S.buyRival(deal.id)) notes.push(step('Викупляю «'+deal.name+'» за '+amount(deal.cost),
    'За чотири тижні ми в плюсі. Залишаю запас на чотири тижні витрат. Нова команда додасть 6% до базового потоку людей. Не кожен з них зробить покупку.'));
  const tired = s.founder.energy < 45, build = p.queue.length && (!S.reqOk() || !S.hasFlag('pay'));
  const story = cityStory(S);
  if (story && !story.picked) {
    const prefer = tired ? 'rest' : p.quality < 90 ? 'quality' : 'crowd';
    const gift = story.options.find(o=>o.key===prefer) || story.options.find(o=>o.key==='crowd') || story.options[0];
    if (S.takeStory(gift.key,gift.label)) {
      const why = { quality:'Кращий продукт допомагає втримати клієнтів.', work:'Додаткові очки прискорюють роботу над завданнями в черзі.', rest:'Відпочинок допомагає повернути сили.', crowd:'Більше людей побачать нашу пропозицію без витрат на рекламу.' };
      notes.push(step('Пригода «'+story.title+'» — '+gift.label,why[gift.key]+' '+gift.effect));
    }
  }
  S.chooseBoost(tired ? 'rest' : build ? 'build' : 'crowd');
  notes.push(tired ? step('Бонус «Пікнік»','Енергії лишилося '+Math.round(s.founder.energy)+'%. Пікнік поверне до 25 одиниць енергії.') :
    build ? step('Бонус «Майстерня»','Додаткові 12 очок роботи допоможуть швидше підготувати потрібну функцію.') :
    step('Бонус «Фестиваль»','Додаємо 350 до потоку людей без витрат. Покупцями стане лише частина відвідувачів.'));
  applyWeekPlan(S,tired ? 'rest' : build ? 'make' : 'reach');
  notes.push(tired ? step('Виділяю 25 годин на відпочинок','Коли бракує сил, робота сповільнюється. Відновлюємо енергію.') :
    build ? step('Виділяю 25 годин на продукт','Бракує функції, без якої клієнти не зможуть купити або використати продукт.') :
    step('Планую 15 годин на дописи й 10 на продажі','Дописи знайомлять людей із продуктом. Розмови з клієнтами допомагають перетворити інтерес на покупки.'));
  return notes;
}

const speeds = [0.5, 1, 2, 4, 8];
function outcome(w) {
  const diff = w.rev-w.cost;
  const title = diff > 0 ? 'Прибуток '+amount(diff) : diff < 0 ? 'Збиток '+amount(-diff) : 'Вийшли в нуль';
  const math = 'Виручка '+amount(w.rev)+' − витрати '+amount(w.cost)+' = '+amount(diff)+'. ';
  let why = diff < 0 ? 'Щоб вийти в нуль, треба додатково заробити або заощадити '+amount(-diff)+'.' :
    diff > 0 ? 'Після всіх витрат залишилися гроші на розвиток.' : 'Виручка покрила всі витрати.';
  if (w.pilotFee) why = 'Із виручки '+amount(w.pilotFee)+' — оплата за демонстрацію. Після четвертої виплати витрати доведеться покривати продажами.';
  if (w.grant) why += ' Допомога міста поповнила рахунок, але до виручки не входить.';
  return step(title,math+why);
}

// Журнал існує лише в пам’яті вкладки. Зміна темпу не повторює рішень.
export function session() {
  return {
    speed:1, notes:[], index:0, elapsed:0, history:[],
    clearSteps() { this.notes=[]; this.index=this.elapsed=0; },
    reset() { this.clearSteps(); this.history=[]; },
    delay() { return 300/this.speed; },
    setSpeed(value) { if (speeds.includes(value)) this.speed=value; },
    record(S,notes) {
      const w = S.s.history.at(-1);
      this.notes = [...notes,outcome(w)];
      this.index=this.elapsed=0;
      this.history.unshift({week:w.week+1,notes:this.notes});
      if (this.history.length>12) this.history.pop();
    },
    move(delta,ticks) {
      this.index = Math.max(0,Math.min(this.notes.length-1,this.index+delta));
      this.elapsed = this.index*ticks;
    },
    advance(ticks) {
      this.elapsed++;
      this.index = Math.floor(this.elapsed/ticks);
      return this.index >= this.notes.length;
    }
  };
}

export function explain(coach) {
  const sections = coach.history.map(({week,notes},i)=>`<details ${i?'':'open'}>
    <summary>Тиждень ${week} · ${esc(notes.at(-1).what)}</summary>
    <ol>${notes.map(n=>`<li><b>${esc(n.what)}</b><p>${esc(n.why)}</p></li>`).join('')}</ol></details>`);
  modal({title:'Як працює автопілот',cls:'coach-log',html:`
    <p>Гра на паузі. Тут можна переглянути рішення за останні 12 тижнів автопілота.</p>
    ${sections.join('')}<button class="btn primary" data-md-close>До міста</button>`});
}

export function panel(S,active,coach) {
  const s = S.s, last = s.history.at(-1), current = coach.notes[coach.index];
  return `<section class="coach" aria-label="Демонстрація викладача">
    <div class="coach-title"><b>${icon('rocket',18)} ${s.over?'Гру завершено':active?'Автопілот працює':'Режим викладача'}</b><small>Без збереження · ${s.flags.format==='physical'?'Фізичний бізнес':'Онлайн-бізнес'}</small></div>
    ${s.over?'':`<div class="coach-speed" role="group" aria-label="Швидкість автопілота">
      <span>Швидкість</span>${speeds.map(rate=>`<button type="button" data-act="autoSpeed" data-speed="${rate}" aria-pressed="${rate===coach.speed}">${String(rate).replace('.',',')}×</button>`).join('')}
    </div>`}
    <div class="coach-buttons">${s.over?'<button class="btn" data-act="go" data-to="report">Звіт</button><button class="btn primary" data-act="newGame">Нова гра</button>':`
    <button class="btn primary" data-act="autoPlay">${icon(active?'pause':'play',16)}${active?'Пауза':'Автопілот'}</button>
    <button class="btn" data-act="autoStep">+1 тиждень</button>`}</div>
    <div class="coach-info">
      <div class="coach-total">${last?`<b>Тиждень ${last.week+1} · ${outcome(last).what}</b>`:'<b>Мета — прибуткові продажі</b>'}
      ${last?`<small>Виручка ${amount(last.rev)} · Витрати ${amount(last.cost)}</small>`:''}
      ${coach.history.length?'<button data-act="autoExplain">Усі кроки й розрахунок →</button>':''}</div>
      <div class="coach-caption" aria-live="polite" aria-atomic="true">${current?`<b>Крок ${coach.index+1} з ${coach.notes.length} · ${esc(current.what)}</b><p>${esc(current.why)}</p>`:
        s.over?'Відкрийте звіт або почніть нову гру.':'Натисніть «Автопілот», щоб бачити пояснення по черзі, або «+1 тиждень», щоб одразу переглянути результат.'}</div>
      ${current ? `<div class="coach-arrows">
        <button data-act="autoBack" aria-label="Попереднє пояснення" ${coach.index===0?'disabled':''}>←</button>
        <button data-act="autoNext" aria-label="Наступне пояснення" ${coach.index===coach.notes.length-1?'disabled':''}>→</button>
      </div>` : ''}
    </div></section>`;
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
