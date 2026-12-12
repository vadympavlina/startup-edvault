import test from 'node:test';
import assert from 'node:assert/strict';
import { bindCamera, defaultView } from '../startupsim/js/city-camera.js';

function setup() {
  const view = defaultView();
  const canvas = new EventTarget();
  const bar = new EventTarget();
  const readout = {};
  bar.querySelector = () => readout;
  Object.assign(canvas, {
    nextElementSibling: bar, style: {}, dataset: { renderer: 'three' },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
  });
  const refresh = bindCamera(canvas, () => view, () => refresh());
  function wheel(deltaY) {
    const event = Object.assign(new Event('wheel', { cancelable: true }), {
      clientX: 640, clientY: 260, deltaY, deltaMode: 0,
    });
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  }
  function click(camera) {
    bar.closest = () => ({ dataset: { camera } });
    bar.dispatchEvent(new Event('click'));
  }
  return { view, canvas, readout, wheel, click };
}

test('Масштабування тримає точку під курсором та обмежує віддалення і наближення', () => {
  const { view, wheel, readout } = setup();
  assert.ok(wheel(-100));
  assert.ok(Math.abs(view.x + view.zoom * 160 - 160) < 1e-6);
  assert.ok(Math.abs(view.y - view.zoom * 40 + 40) < 1e-6);
  for (let i = 0; i < 8; i++) wheel(-160);
  assert.equal(readout.textContent, '350%');
  for (let i = 0; i < 8; i++) wheel(160);
  assert.equal(readout.textContent, '65%');
});

test('«Усе місто» скидає ракурс, масштаб і зсув, а 2D залишає прокрутку сторінці', () => {
  const { view, click, wheel, canvas } = setup();
  click('right');
  assert.equal(view.angle, Math.PI / 2);
  wheel(-90);
  click('home');
  assert.deepEqual(view, defaultView());
  canvas.dataset.renderer = 'canvas';
  assert.equal(wheel(-100), false);
  assert.deepEqual(view, defaultView());
});
