import test from 'node:test';
import assert from 'node:assert/strict';
import { frameBudget, graphicsMode, surfaceSize } from '../startupsim/js/city-performance.js';

test('Автовибір легкої графіки враховує процесор, пам’ять та затримки', () => {
  assert.equal(graphicsMode('auto', { hardwareConcurrency: 2 }), 'eco');
  assert.equal(graphicsMode('auto', { deviceMemory: 4 }), 'eco');
  assert.equal(graphicsMode('auto', {}, true), 'eco');
  assert.equal(graphicsMode('auto', {}), 'detail');
  assert.equal(graphicsMode('detail', { hardwareConcurrency: 2 }, true), 'detail');
  assert.equal(graphicsMode('flat', {}), 'flat');
});
test('На паузі, за панеллю та у 2D постійний цикл малювання не потрібен', () => {
  assert.equal(frameBudget('detail', false), 0);
  assert.equal(frameBudget('eco', true, false, true), 0);
  assert.equal(frameBudget('detail', true, true), 0);
  assert.equal(frameBudget('flat', true), 0);
  assert.equal(frameBudget('eco', true), 125);
  assert.equal(frameBudget('eco', true, false, false, true), 250);
});
test('Ширина полотна обмежена навіть на екрані з високою щільністю пікселів', () => {
  assert.equal(surfaceSize(900, 3, 'eco'), 960);
  assert.equal(surfaceSize(900, 3, 'detail'), 1440);
  assert.equal(surfaceSize(360, 1, 'flat'), 640);
  assert.equal(surfaceSize(743, 1, 'eco') % 8, 0);
});
