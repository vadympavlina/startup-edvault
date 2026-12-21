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
const profile = $('profile');
const profileInputs = [...profile.querySelectorAll('input')];
const profileLink = $('profile-link');
let activeLink;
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

  return { id, card, input, link, option, showHint, title, number };
});

const answered = value => /[^\s\u200B-\u200F\u2060\uFEFF]/u.test(value);
// Плоский формат v1 дає змогу продовжити старі чернетки без полів учня.
const controls = [...profileInputs, ...fields.map(f => f.input)];
const readDraft = () => Object.fromEntries(controls.map(input => [input.id, input.value]));
const clean = value => value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
  .trim().replace(/\s+/gu, ' ');
const firstBlank = () => fields.findIndex(f => !answered(f.input.value));
const validDetail = input => {
  const value = clean(input.value);
  return input.id === 'firstName' || input.id === 'lastName' ? /\p{L}/u.test(value) : answered(value);
};
const missingDetail = () => profileInputs.find(input => !validDetail(input));

function pdfName({ firstName, lastName }) {
  // Залишаємо українські літери, апострофи й дефіси. Обмежуємо довжину в байтах для файлових систем.
  const encoder = new TextEncoder();
  function part(value) {
    let result = '';
    for (const ch of value.replace(/[^\p{L}\p{M}\p{N}\p{Pd}'’ʼ]+/gu, ' ').trim()) {
      if (encoder.encode(result + ch).length > 96) break;
      result += ch;
    }
    return result.trim();
  }
  return part(firstName) + ' ' + part(lastName) + ' — Мій шлях у стартапі.pdf';
}

function markField(input, valid) {
  const error = $('error-' + input.id);
  const missing = checked && !valid;
  error.hidden = !missing;
  if (missing) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', error.id);
  } else {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}

function markLink(link, filled, symbol, label) {
  const missing = checked && !filled;
  const state = filled ? 'done' : missing ? 'missing' : 'empty';
  if (link.dataset.state === state) return;
  link.dataset.state = state;
  link.classList.toggle('is-done', filled);
  link.classList.toggle('is-missing', missing);
  link.firstElementChild.innerHTML = filled ? icon('check', 18) : symbol;
  const suffix = filled ? ' — заповнено' : missing ? ' — пропущено' : '';
  link.querySelector('.sv-sr').textContent = suffix;
  label.option.textContent = label.text + suffix;
}

function refresh() {
  for (const input of profileInputs) markField(input, validDetail(input));
  const needsDetails = !!missingDetail();
  markLink(profileLink, !needsDetails, icon('user', 17), { option: jump.options[1], text: 'Мої дані' });
  let done = 0;
  for (const { id, input, link, title, option, number } of fields) {
    const filled = answered(input.value);
    if (filled) done++;
    markField(input, filled);
    const limit = $('limit-' + id);
    limit.hidden = input.value.length < MAX - 100;
    if (!limit.hidden) {
      limit.textContent = input.value.length + ' з ' + MAX + ' символів';
      if (filled) input.setAttribute('aria-describedby', limit.id);
    }
    markLink(link, filled, String(number), { option, text: number + '. ' + title });
  }
  for (const meter of document.querySelectorAll('progress')) {
    meter.max = fields.length;
    meter.value = done;
  }
  for (const count of document.querySelectorAll('.sv-count')) count.textContent = done + ' з ' + fields.length;
  const ready = done === fields.length && !needsDetails;
  if (!resume.hidden) {
    resume.hidden = ready || !controls.some(input => answered(input.value));
    if (!resume.hidden) {
      resume.firstElementChild.textContent = needsDetails ? 'Заповнити мої дані' : 'Продовжити з етапу ' + (firstBlank() + 1);
    }
  }
  end.classList.toggle('is-done', ready);
  $('end-title').textContent = ready ? 'Усі відповіді готові!' : 'Фініш';
  $('end-text').textContent = ready
    ? 'На спільному комп’ютері після завантаження PDF очистіть опитування.'
    : needsDetails ? 'Заповніть свої дані на початку опитування.' : 'Дайте всі відповіді, щоб зберегти PDF.';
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
  const draft = readDraft();
  try {
    if (Object.values(draft).some(Boolean)) {
      localStorage.setItem(KEY, JSON.stringify(draft));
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
  for (const input of controls) {
    const value = answers[input.id];
    input.value = typeof value === 'string' ? value.slice(0, input.maxLength) : '';
  }
  const hasDraft = controls.some(input => answered(input.value));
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
$('answers').addEventListener('input', () => {
  if ($('notice').textContent) $('notice').textContent = '';
  refresh();
  store();
});
window.addEventListener('storage', e => {
  if (e.key === KEY || e.key === null) {
    checked = false;
    restore(e.newValue);
    notify('Чернетку оновлено в іншій вкладці.');
  }
});

function visitProfile(input = missingDetail() || profileInputs[0]) {
  input.focus({ preventScroll: true });
  const height = window.visualViewport?.height ?? innerHeight;
  const narrow = matchMedia('(max-width:580px)').matches;
  const showField = (narrow && input !== profileInputs[0]) || profile.offsetHeight + bar.offsetHeight + 20 > height;
  const target = showField ? input.parentElement : profile;
  target.scrollIntoView({ block: 'start' });
}

function visit(i) {
  const { card, input } = fields[i];
  input.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'start' });
}

function highlight() {
  const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const line = bar.getBoundingClientRect().bottom + 100;
  let next = -1;
  if (last) {
    // Кілька останніх карток можуть одночасно вміститися на екрані.
    const focused = fields.findIndex(f => f.input === document.activeElement && f.input.getBoundingClientRect().top >= line - 100);
    next = focused < 0 ? fields.length - 1 : focused;
  } else {
    while (fields[next + 1]?.card.getBoundingClientRect().top <= line) next++;
  }
  const link = fields[next]?.link || profileLink;
  if (link === activeLink) return;
  activeLink?.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'step');
  activeLink = link;
}
profileLink.addEventListener('click', () => visitProfile());
profile.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  const next = profileInputs[profileInputs.indexOf(e.target) + 1];
  if (next) next.focus();
  else if (missingDetail()) visitProfile();
  else visit(0);
});
resume.addEventListener('click', () => {
  if (missingDetail()) return visitProfile();
  const missing = firstBlank();
  if (missing !== -1) visit(missing);
});
$('answers').addEventListener('focusin', highlight);
jump.addEventListener('change', () => {
  const id = jump.value;
  jump.selectedIndex = 0;
  if (id === 'profile') return visitProfile();
  const index = fields.findIndex(f => f.id === id);
  if (index >= 0) visit(index);
});
window.addEventListener('scroll', highlight, { passive: true });
new ResizeObserver(highlight).observe($('answers'));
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
  for (const input of profileInputs) input.value = '';
  for (const { input, showHint } of fields) {
    input.value = '';
    input.style.removeProperty('height');
    showHint(false);
  }
  refresh();
  window.scrollTo(0, 0);
  if (store()) notify('Опитування очищено. Можна починати знову.');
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
  const detail = missingDetail();
  if (detail) {
    visitProfile(detail);
    notify('Заповніть усі поля розділу «Про вас і стартап».');
    return;
  }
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
    const student = Object.fromEntries(profileInputs.map(input => [input.id, clean(input.value)]));
    const file = await makePDF(data, student);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = pdfName(student);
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
