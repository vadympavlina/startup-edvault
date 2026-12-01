// Симулятор стартапу · кризи й нагоди: звичайні листи-події, але з відомим характером (погана чи добра), місцем у місті й підказкою.
// Нічого не змінює в розрахунках: лише показує, що саме сталося й до чого це належить (панель, позначка над будівлею, погода над містом).
export const CR = {
  bugs: ['Помилки в продукті', 'bad', 'dev'], leak: ['Витік даних', 'bad', 'srv'], competitor: ['Конкурент', 'bad', 'rival'], regulation: ['Перевірка', 'bad', 'app'],
  consumer: ['Скарга клієнта', 'bad', 'app'], refunds: ['Повернення коштів', 'bad', 'app'], slump: ['Спад попиту', 'bad', 'app'], supplier: ['Проблеми з постачальником', 'bad', 'srv'],
  fraud: ['Шахрайство', 'bad', 'app'], quitter: ['Працівник хоче піти', 'bad', 'dev'], quarrel: ['Сварка в команді', 'bad', 'dev'], price: ['Тиск на ціну', 'bad', 'app'], roadwork: ['Ремонт дороги', 'bad', 'app'], holiday: ['Свято в районі', 'good', 'app'], inspection: ['Перевірка', 'bad', 'app'], supplierRise: ['Подорожчання товару', 'bad', 'srv'], breakdown: ['Поломка обладнання', 'bad', 'dev'], rivalShop: ['Нова крамниця поруч', 'bad', 'rival'], taxCheck: ['Запит про документи', 'bad', 'app'],
  boom: ['Сезонний попит', 'good', 'app'], viral: ['Про вас заговорили', 'good', 'mkt'], press: ['Інтерв’ю для видання', 'good', 'mkt'], blogger: ['Пропозиція від блогера', 'good', 'mkt'],
  partner: ['Партнерство', 'good', 'mkt'], pilot: ['Пілот від організації', 'good', 'app'], acquire: ['Пропозиція купити компанію', 'good', 'hq'], contest: ['Конкурс', 'good', 'hq'],
  customDeal: ['Замовлення на розробку', 'good', 'dev'], cofounder: ['Пропозиція співзасновника', 'good', 'hq'], intern: ['Стажист', 'good', 'dev'],
};
export const crisisOf = m => { const c = CR[m?.ev]; return c ? { t: c[0], tone: c[1], at: c[2] } : { t: 'Лист', tone: '', at: 'hq' }; };
// листи, що чекають рішення
export const activeCrises = S => S.s.inbox.filter(m => m.choices && m.chosen == null).map(m => ({ id: m.id, ...crisisOf(m) }));
// настрій міста: «bad», якщо є хоч одна поганa подія; інакше «good», якщо є добра; інакше порожньо
export const cityMood = S => { const a = activeCrises(S); return a.some(c => c.tone === 'bad') ? 'bad' : a.some(c => c.tone === 'good') ? 'good' : ''; };
// скільки криз уже пережито (для місії)
export const survived = S => S.s.inbox.filter(m => m.chosen != null && CR[m.ev]?.[1] === 'bad').length;
