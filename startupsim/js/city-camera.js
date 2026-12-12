const initial = { angle: Math.PI / 4, tilt: Math.PI / 6, zoom: 1, x: 0, y: 0 };
const limit = (x, min, max) => Math.max(min, Math.min(x, max));
export const defaultView = () => ({ ...initial });

export function bindCamera(canvas, getView, invalidate) {
  const bar = canvas.nextElementSibling;
  const readout = bar.querySelector('span');
  const pointers = new Map();
  const active = () => canvas.dataset.renderer === 'three';
  let dragged = false,
    pan = false,
    start;
  function update() {
    const view = getView();
    view.tilt = limit(view.tilt, 0.34, 1.22);
    view.x = limit(view.x, -420 * view.zoom, 420 * view.zoom);
    view.y = limit(view.y, -350 * view.zoom, 350 * view.zoom);
    canvas.style.cursor = pointers.size ? 'grabbing' : '';
    invalidate();
  }
  function magnify(factor, x = 0, y = 0, dx = 0, dy = 0) {
    const v = getView();
    const zoom = limit(v.zoom * factor, 0.65, 3.5);
    v.x = x + ((v.x - x) * zoom) / v.zoom + dx;
    v.y = y + ((v.y - y) * zoom) / v.zoom + dy;
    v.zoom = zoom;
    update();
  }
  bar.addEventListener('click', (e) => {
    const action = e.target.closest('button')?.dataset.camera;
    if (!active() || !action) return;
    if (action === 'in' || action === 'out') return magnify(action === 'in' ? 1.25 : 0.8);
    const v = getView();
    if (action === 'home') Object.assign(v, initial);
    else v.angle += ((action === 'left' ? -1 : 1) * Math.PI) / 4;
    update();
  });
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 960) / r.width - 480,
      y: ((e.clientY - r.top) * 600) / r.height - 300,
    };
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active()) return;
      e.preventDefault();
      const p = point(e);
      magnify(Math.exp(-limit(e.deltaY * (e.deltaMode ? 20 : 1), -160, 160) * 0.0026), p.x, p.y);
    },
    { passive: false },
  );
  canvas.addEventListener('contextmenu', (e) => {
    if (active()) e.preventDefault();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!active() || pointers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, point(e));
    dragged = pointers.size > 1;
    start = { x: e.clientX, y: e.clientY };
    pan = e.button !== 0 || e.shiftKey;
  });
  function pair() {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  canvas.addEventListener('pointermove', (e) => {
    if (!active() || !pointers.has(e.pointerId)) return;
    if (!dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    dragged = true;
    const p = point(e),
      prev = pointers.get(e.pointerId);
    const before = pointers.size === 2 ? pair() : null;
    pointers.set(e.pointerId, p);
    if (before) {
      const after = pair();
      magnify(after.d / before.d, before.x, before.y, after.x - before.x, after.y - before.y);
      return;
    }
    const v = getView(),
      dx = p.x - prev.x,
      dy = p.y - prev.y;
    if (pan) {
      v.x += dx;
      v.y += dy;
    } else {
      v.angle -= dx * 0.007;
      v.tilt += dy * 0.004;
    }
    update();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, (e) => {
      if (pointers.delete(e.pointerId) && !pointers.size) canvas.style.cursor = '';
    });
  }
  canvas.addEventListener(
    'click',
    (e) => {
      if (active() && dragged) {
        e.stopImmediatePropagation();
        dragged = false;
      }
    },
    true,
  );
  canvas.addEventListener(
    'mousemove',
    (e) => {
      if (active() && pointers.size) e.stopImmediatePropagation();
    },
    true,
  );
  return () => {
    const value = Math.round(getView().zoom * 100) + '%';
    if (readout.textContent !== value) readout.textContent = value;
  };
}
