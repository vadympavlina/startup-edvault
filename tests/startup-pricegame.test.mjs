// Міні-гра «Ціна»: розподіл покупців, продаж за днем, найвигідніша ціна, ліміт пробних днів.
//   node --test tests/startup-pricegame.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCustomers, runDay, bestPrice, shareAt, histogram, testsLeft, N_DAY, TESTS_PER_WEEK } from '../startupsim/js/pricegame.js';

// детермінований «випадковий» ряд для перевірок
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

test('покупці: потрібна кількість, додатні межі, медіана поруч із заданою', () => {
  const w = makeCustomers(100, 2000, lcg(1)); assert.equal(w.length, 2000); assert.ok(w.every(x => x >= 1));
  const med = [...w].sort((a, b) => a - b)[1000]; assert.ok(med > 90 && med < 110, 'медіана ≈ 100: ' + med);
  assert.equal(makeCustomers(50, undefined, lcg(2)).length, N_DAY);
});
test('день: купують ті, кому ціна не більша за межу; виручка й прибуток рахуються', () => {
  const r = runDay([50, 80, 100, 120], 100, 40);
  assert.deepEqual(r.buyers, [false, false, true, true]); assert.equal(r.sold, 2); assert.equal(r.left, 2); assert.equal(r.revenue, 200); assert.equal(r.profit, 120);
  assert.equal(runDay([10, 20], 5).sold, 2); assert.equal(runDay([10, 20], 999).sold, 0);
});
test('найвигідніша ціна: з витратами не нижча за витрати, без витрат максимізує виручку', () => {
  const w = [30, 60, 90, 120, 150];
  assert.equal(bestPrice(w, 0, 200, 10).price, 90, '3 × 90 = 270 найбільша виручка');
  const b = bestPrice(w, 100, 200, 10); assert.ok(b.price >= 100, 'ціна не нижча за витрати'); assert.ok(b.profit >= 0);
  assert.equal(bestPrice([10], 0, 10, 10).price, 10);
});
test('частка покупців у теорії спадає з ціною', () => {
  assert.equal(shareAt(100, 0), 1); assert.ok(Math.abs(shareAt(100, 100) - .5) < .01);
  assert.ok(shareAt(100, 50) > shareAt(100, 100) && shareAt(100, 100) > shareAt(100, 200)); assert.ok(shareAt(100, 1000) < .01);
});
test('гістограма розкладає всіх покупців по відрізках', () => {
  const h = histogram([5, 15, 25, 95, 400], 100, 4); assert.equal(h.length, 4); assert.equal(h.reduce((a, b) => a + b, 0), 5); assert.equal(h[3], 2);
});
test('ліміт пробних днів скидається на новий тиждень', () => {
  const S = { s: { week: 3, flags: {} } }; assert.equal(testsLeft(S), TESTS_PER_WEEK);
  S.s.flags = { ptw: 3, ptn: 2 }; assert.equal(testsLeft(S), TESTS_PER_WEEK - 2);
  S.s.flags = { ptw: 3, ptn: 9 }; assert.equal(testsLeft(S), 0);
  S.s.week = 4; assert.equal(testsLeft(S), TESTS_PER_WEEK, 'новий тиждень');
});
