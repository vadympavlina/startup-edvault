import { icon } from '../startupsim/js/icons.js';
import { questions } from './questions.js';
import { makePDF } from './pdf.js';

const $ = id => document.getElementById(id);
const KEY = 'edvault.startup.survey.v1';
const MAX = 1500;
const saveButtons = document.querySelectorAll('button[type="submit"]');
const dialog = $('confirm');
const jump = $('jump');
const status = $('status');
const end = document.querySelector('.sv-end');
const bar = document.querySelector('.sv-bar');
let checked = false;
let busy = false;
const resume = $('resume');
let active = -1;
let noticeTimer;

for (const el of document.querySelectorAll('[data-icon]')) {
  el.innerHTML = icon(el.dataset.icon, el.classList.contains('sv-tile') ? 26 : 21);
}

// Тут у розмітці тільки статичні описи етапів. Відповіді потрапляють лише у .value.
const fields = questions.map(({ id, title, prompt, hint, icon: symbol, color }, i) => {
  const number = i + 1;
  const card = document.createElement('section');
  card.className = 'sv-paper sv-card';
  card.innerHTML = `
    <div class="sv-head">
      <span class="sv-tile" data-color="${color}">${icon(symbol, 29)}</span>
      <div>
        <span class="sv-step">Етап ${String(number).padStart(2, '0')}</span>
        <h2 id="title-${id}">${title}</h2>
      </div>
      <button type="button" class="sv-hint" aria-expanded="false" aria-controls="hint-${id}"
        aria-label="Згадати етап «${title}»" title="Згадати етап">
        ${icon('bulb', 18)}<span>Згадати етап</span>${icon('down', 16)}
      </button>
    </div>
    <p class="sv-note" hidden id="hint-${id}">${hint}</p>
    <label for="${id}">${prompt}</label>
    <textarea id="${id}" rows="3" required maxlength="${MAX}" placeholder="Я пам’ятаю… Це важливо, бо…"></textarea>
    <p id="limit-${id}" class="sv-limit" hidden></p>
    <p id="error-${id}" class="sv-error" hidden>Напишіть відповідь на це запитання, щоб зберегти PDF.</p>`;
  $('cards').append(card);
  const input = $(id);
  const toggle = card.querySelector('button');
  function showHint(open) {
    $('hint-' + id).hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => showHint($('hint-' + id).hidden));

  const li = document.createElement('li');
  const link = document.createElement('button');
  link.className = 'sv-link';
  link.type = 'button';
  link.innerHTML = `<span>${number}</span> ${title}<span class="sv-sr"></span>${icon('right', 16)}`;
  li.append(link);
  $('stages').append(li);
  link.addEventListener('click', () => visit(i));
  const option = new Option('', id);
  jump.add(option);

  input.addEventListener('input', () => {
    if (checked) $('notice').textContent = '';
    refresh();
    store();
  });
  return { id, card, input, link, option, showHint, title, number };
});

const answered = value => /[^\s\u200B-\u200F\u2060\uFEFF]/u.test(value);
const readAnswers = () => Object.fromEntries(fields.map(({ id, input }) => [id, input.value]));

const firstBlank = () => fields.findIndex(f => !answered(f.input.value));

function refresh() {
  let done = 0;
  for (const { id, input, link, title, option, number } of fields) {
    const filled = answered(input.value);
    if (filled) done++;
    const missing = checked && !filled;
    $('error-' + id).hidden = !missing;
    if (missing) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    const limit = $('limit-' + id);
    limit.hidden = input.value.length < MAX - 100;
    if (!limit.hidden) limit.textContent = input.value.length + ' з ' + MAX + ' символів';

    if (missing) input.setAttribute('aria-describedby', 'error-' + id);
    else if (!limit.hidden) input.setAttribute('aria-describedby', 'limit-' + id);
    else input.removeAttribute('aria-describedby');

    const state = filled ? 'done' : missing ? 'missing' : 'empty';
    if (link.dataset.state === state) continue;
    link.dataset.state = state;
    link.classList.toggle('is-done', filled);
    link.classList.toggle('is-missing', missing);
    link.firstElementChild.innerHTML = filled ? icon('check', 18) : String(number);
    const suffix = filled ? ' — є відповідь' : missing ? ' — пропущено' : '';
    link.querySelector('.sv-sr').textContent = suffix;
    option.textContent = number + '. ' + title + suffix;
  }
  for (const meter of document.querySelectorAll('progress')) {
    meter.max = fields.length;
    meter.value = done;
  }
  for (const count of document.querySelectorAll('.sv-count')) count.textContent = done + ' з ' + fields.length;
  const ready = done === fields.length;
  if (!resume.hidden) {
    resume.hidden = ready || !done;
    resume.firstElementChild.textContent = 'Продовжити з етапу ' + (firstBlank() + 1);
  }
  end.classList.toggle('is-done', ready);
  $('end-title').textContent = ready ? 'Усі відповіді готові!' : 'Фініш';
  $('end-text').textContent = ready ? 'Збережіть свою роботу на пристрої.' : 'Дайте всі відповіді, щоб зберегти PDF.';
}

function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 4300);
}

function showStatus(text, error = false) {
  if (text === status.textContent) return;
  status.classList.toggle('is-error', error);
  status.innerHTML = icon(error ? 'alert' : 'check', 21);
  status.append(document.createTextNode(text));
}

function store() {
  const answers = readAnswers();
  try {
    if (Object.values(answers).some(Boolean)) {
      localStorage.setItem(KEY, JSON.stringify(answers));
      showStatus('Збережено в браузері');
    } else {
      localStorage.removeItem(KEY);
      showStatus('Зберігаємо в браузері');
    }
    return true;
  } catch {
    showStatus('Чернетку не збережено', true);
    notify('Браузер не може зберегти зміни. Завантажте PDF перед закриттям сторінки.');
    return false;
  }
}

function restore(raw) {
  let answers;
  try {
    answers = JSON.parse(raw || '{}');
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new Error();
  } catch {
    answers = {};
    notify('Не вдалося прочитати чернетку. Заповніть опитування ще раз.');
  }
  for (const { id, input } of fields) {
    input.value = typeof answers[id] === 'string' ? answers[id].slice(0, MAX) : '';
  }
  const hasDraft = fields.some(f => answered(f.input.value));
  resume.hidden = !hasDraft;
  showStatus(hasDraft ? 'Чернетку відновлено' : 'Зберігаємо в браузері');
  refresh();
}
try {
  restore(localStorage.getItem(KEY));
} catch {
  showStatus('Збереження недоступне', true);
  refresh();
}
window.addEventListener('storage', e => {
  if (e.key === KEY || e.key === null) {
    checked = false;
    restore(e.newValue);
    notify('Відповіді оновлено в іншій вкладці.');
  }
});

function visit(i) {
  const { card, input } = fields[i];
  input.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'start' });
}

function highlight() {
  const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const line = bar.getBoundingClientRect().bottom + 100;
  let next = 0;
  if (last) {
    // Кілька останніх карток можуть одночасно вміститися на екрані.
    const focused = fields.findIndex(f => f.input === document.activeElement && f.input.getBoundingClientRect().top >= line - 100);
    next = focused < 0 ? fields.length - 1 : focused;
  } else {
    while (fields[next + 1]?.card.getBoundingClientRect().top <= line) next++;
  }
  if (next === active) return;
  fields[active]?.link.removeAttribute('aria-current');
  fields[next].link.setAttribute('aria-current', 'step');
  active = next;
}
resume.addEventListener('click', () => {
  const missing = firstBlank();
  if (missing !== -1) visit(missing);
});
$('cards').addEventListener('focusin', highlight);
jump.add(new Option('Оберіть етап', '', true, true), 0);
jump.options[0].disabled = true;
jump.addEventListener('change', () => {
  const index = jump.selectedIndex - 1;
  jump.selectedIndex = 0;
  if (index >= 0) visit(index);
});
window.addEventListener('scroll', highlight, { passive: true });
new ResizeObserver(highlight).observe($('cards'));
highlight();

$('clear').disabled = false;
$('clear').addEventListener('click', () => {
  $('notice').textContent = '';
  dialog.showModal();
});
$('cancel').addEventListener('click', () => dialog.close());
$('erase').addEventListener('click', () => {
  dialog.close();
  checked = false;
  for (const { input, showHint } of fields) {
    input.value = '';
    input.style.removeProperty('height');
    showHint(false);
  }
  refresh();
  window.scrollTo(0, 0);
  if (store()) notify('Відповіді очищено. Можна починати знову.');
  else notify('Не вдалося видалити збережену чернетку з браузера.');
});

function exporting(value) {
  busy = value;
  $('clear').disabled = busy;
  for (const b of saveButtons) {
    b.disabled = busy;
    b.lastElementChild.textContent = busy ? 'Готуємо PDF…' : 'Зберегти PDF';
  }
}
exporting(false);
$('answers').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  checked = true;
  refresh();
  const missing = firstBlank();
  if (missing !== -1) {
    visit(missing);
    notify('Заповніть пропущені відповіді. Перша на етапі ' + (missing + 1) + '.');
    return;
  }
  exporting(true);
  try {
    const data = fields.map(({ input, card }, i) => ({
      ...questions[i], answer: input.value.trim(),
      fill: getComputedStyle(card.querySelector('.sv-tile')).backgroundColor,
    }));
    const file = await makePDF(data);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = 'Мій шлях у стартапі.pdf';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    notify('PDF готовий. Відповіді залишаються на сторінці.');
  } catch (error) {
    console.error(error);
    notify('Не вдалося створити PDF. Спробуйте зберегти ще раз.');
  } finally {
    exporting(false);
  }
});
