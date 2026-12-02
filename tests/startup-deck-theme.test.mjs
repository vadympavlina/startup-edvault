// Колір презентації з брендингу: гарантований контраст і захист від чужого коду в значенні кольору.
import test from 'node:test';
import assert from 'node:assert/strict';
import { themeOf, contrast, HEX } from '../startupsim/js/deck-theme.js';

const pairs = t => [['чорнило на маркері', t.ink, t.mk, 7], ['чорнило на папері', t.ink, t.paper, 12], ['рукопис на папері', t.hand, t.paper, 4.5], ['текст на бейджі', t.accInk, t.acc, 4.5], ['чорнило на нотатці 1', t.ink, t.n1, 7], ['чорнило на нотатці 2', t.ink, t.n2, 7]];
const hex = n => '#' + (n >>> 0).toString(16).padStart(8, '0').slice(2);

test('themeOf: усі кольори — #rrggbb, контраст не нижчий за норму для будь-яких двох кольорів', () => {
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const cases = [['#ffffff', '#ffffff'], ['#000000', '#000000'], ['#ffff00', '#00ffff'], ['#888888', '#777777'], ['#ff0000', ''], ['#fde047', '#fff3a0'], ['#111827', '#f9fafb']];
  for (let i = 0; i < 400; i++) cases.push([hex(rnd() * 0xffffff), rnd() < .3 ? '' : hex(rnd() * 0xffffff)]);
  for (const [a, b] of cases) {
    const t = themeOf(a, b);
    for (const k of ['c1', 'c2', 'ink', 'paper', 'mk', 'acc', 'accInk', 'n1', 'n2', 'hand', 'grey', 'line']) assert.match(t[k], HEX, `${k} для ${a}/${b}`);
    for (const [name, x, y, min] of pairs(t)) assert.ok(contrast(x, y) >= min, `${name}: ${contrast(x, y).toFixed(2)} < ${min} для ${a}/${b}`);
  }
});

test('themeOf: чужий код у кольорі не потрапляє в стилі, лишаються типові кольори', () => {
  for (const bad of ['red;}body{display:none', '#12345', 'url(javascript:alert(1))', '<script>', '#ggg000', null, undefined, 42]) {
    const t = themeOf(bad, bad);
    assert.match(t.c1, HEX); assert.match(t.c2, HEX);
    assert.equal(t.c1, '#4f46e5');
  }
});

test('themeOf: без другого кольору підбирається сусідній відтінок, відмінний від головного', () => {
  const t = themeOf('#0f766e', '');
  assert.notEqual(t.c1, t.c2); assert.match(t.c2, HEX);
});
