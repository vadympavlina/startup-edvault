import * as T from './three.module.min.js';

export { bindCamera, defaultView } from './city-camera.js';
// One orthographic unit projects onto a 84 × 42 diamond, matching the map and its hit areas.
export function createCity3D(light = false) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: !light,
    powerPreference: 'low-power',
  });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: !light });
  const scene = new T.Scene(),
    scale = 42 * Math.SQRT2;
  const camera = new T.OrthographicCamera(-480 / scale, 480 / scale, 306 / scale, -294 / scale, 0.1, 80);
  const sun = new T.DirectionalLight(0xfff3df, 2.1),
    sky = new T.HemisphereLight(0xfffeff, 0xd6dcff, 2);
  sun.position.set(-4, 9, 5);
  scene.add(sun, sky);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, bottom: -9, top: 9, near: 0.1, far: 34 });
  sun.target.position.set(4, 0, 4);
  scene.add(sun.target);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.016;
  sun.shadow.bias = -0.0004;
  const shapes = {
    box: new T.BoxGeometry(),
    sphere: new T.IcosahedronGeometry(1, 1),
    gem: new T.OctahedronGeometry(),
    pole: new T.CylinderGeometry(1, 1, 1, 12),
    cone: new T.ConeGeometry(1, 1, 1, 8),
  };
  const solid = new T.MeshLambertMaterial(),
    glow = new T.MeshBasicMaterial(),
    matrix = new T.Object3D(),
    color = new T.Color();
  const simple = {
    sphere: new T.IcosahedronGeometry(1, 0),
    pole: new T.CylinderGeometry(1, 1, 1, 6),
    cone: new T.ConeGeometry(1, 1, 1, 5),
  };
  let eco = light;
  function batch(dynamic) {
    const groups = new Map();
    function reset() {
      for (const [key, mesh] of groups) {
        mesh.count = 0;
        const type = key.split(':')[0];
        mesh.geometry = (eco && simple[type]) || shapes[type];
        mesh.receiveShadow = !eco && mesh.material === solid;
      }
    }
    function add(type, tint, x, y, z, w, h, d, ry = 0, rz = 0, rx = 0) {
      const lit = typeof tint !== 'string' || !tint.startsWith('!');
      const key = type + ':' + lit;
      let m = groups.get(key);
      if (!m) {
        m = new T.InstancedMesh(
          (eco && simple[type]) || shapes[type],
          lit ? solid : glow,
          dynamic ? (type === 'box' ? 1024 : 256) : type === 'box' ? 8192 : 1024,
        );
        m.frustumCulled = false;
        m.count = 0;
        m.receiveShadow = lit && !eco;
        m.castShadow = lit && !dynamic;
        scene.add(m);
        groups.set(key, m);
      }
      matrix.position.set(x, y, z);
      matrix.scale.set(w, h, d);
      matrix.rotation.set(rx, ry, rz, 'YXZ');
      matrix.updateMatrix();
      m.setMatrixAt(m.count, matrix.matrix);
      m.setColorAt(m.count++, color.set(lit ? tint : tint.slice(1)));
    }
    function flush() {
      for (const m of groups.values()) {
        if (!m.count) continue;
        for (const attribute of [m.instanceMatrix, m.instanceColor]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, m.count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    }
    return { add, reset, flush };
  }
  const fixed = batch(false),
    actors = batch(true);
  const box = (...args) => fixed.add('box', ...args);
  const post = (c, x, y, z, r, h) => fixed.add('pole', c, x, y, z, r, h, r);
  const white = '#fff7e7',
    slate = '#30405d',
    neon = '!#59faff',
    pink = '!#ff63dd',
    gold = '!#ffdc73';
  let online = false,
    level = 0,
    night = false,
    lastKey = '',
    lastFrame = '',
    cached = document.createElement('canvas');
  const rnd = (i, j) => Math.abs(Math.sin(i * 41.31 + j * 15.49) * 731.4) % 1;
  function tree(x, z, s, k) {
    if (online) {
      post('#384276', x, 0.06, z, 0.19 * s, 0.09);
      fixed.add('gem', k ? '#a972ff' : '#26cedf', x, 0.39 * s, z, 0.2 * s, 0.38 * s, 0.2 * s);
      fixed.add('gem', k ? pink : neon, x, 0.47 * s, z, 0.149 * s, 0.18 * s, 0.15 * s);
      return;
    }
    post('#965733', x, 0.2 * s, z, 0.05 * s, 0.38 * s);
    if (k)
      for (let a = 0; a < 3; a++)
        fixed.add(
          'cone',
          ['#177764', '#299457', '#6dbf64'][a],
          x,
          (0.36 + 0.164 * a) * s,
          z,
          (0.294 - a * 0.049) * s,
          0.46 * s,
          (0.294 - a * 0.049) * s,
        );
    else {
      fixed.add('sphere', '#3a9d58', x, 0.51 * s, z, 0.3 * s, 0.34 * s, 0.29 * s);
      fixed.add(
        'sphere',
        '#87c947',
        x - 0.052 * s,
        0.655 * s,
        z + 0.052 * s,
        0.253 * s,
        0.236 * s,
        0.243 * s,
      );
    }
  }
  function tile(i, j, pond) {
    const road = i === 5 || j === 5,
      n = rnd(i + 2, j + 3);
    const base = online ? '#172951' : '#bc8260';
    if (!eco) box(base, i, -0.226, j, 1, 0.395, 1);
    if (eco) box(base, i, -0.215, j, 1, 0.424, 1);
    else box(online ? '#192855' : '#79ad52', i, -0.065, j, 1, 0.125, 1);
    box(
      online ? (n > 0.5 ? '#243866' : '#233260') : n > 0.55 ? '#a5d475' : '#94cb6e',
      i,
      -0.019,
      j,
      0.997,
      0.04,
      0.997,
    );
    if (online) box(neon, i, -0.142, j, 1.003, 0.032, 1.003);
    if (pond) {
      if (!online && i === 8 && j === 1) {
        for (let a = -2; a <= 2; a++) box('#bf8251', i - 0.19, 0.083, j + a * 0.115, 0.62, 0.046, 0.105);
        for (let a of [-1, 1]) post('#865030', i + 0.07, 0.104, j + 0.224 * a, 0.04, 0.2);
      }
      if (!online && i === 9 && j === 2) {
        fixed.add('sphere', white, i, 0.091, j, 0.176, 0.096, 0.103);
        fixed.add('sphere', white, i - 0.111, 0.193, j, 0.078, 0.085, 0.079);
        box('#ff9d27', i - 0.199, 0.166, j, 0.098, 0.038, 0.066);
      }
      box(online ? '#385ace' : '#49c4eb', i, 0.009, j, 1, 0.018, 1);
      for (let k = 0; k < 4; k++)
        box(
          online ? neon : '#c4f8fd',
          i - 0.27 + rnd(k, i) * 0.54,
          0.023,
          j - 0.34 + 0.21 * k,
          0.095 + 0.14 * rnd(i, k),
          0.008,
          0.028,
        );
      return;
    }
    if (!road) return;
    const line = (a, b, w, d, c, y) =>
      box(c, i + (i === 5 ? b : a), y, j + (i === 5 ? a : b), i === 5 ? d : w, 0.014, i === 5 ? w : d);
    box(online ? '#101935' : '#505870', i, 0.014, j, 1, 0.025, 1);
    if (i === 5 && j === 5) return;
    for (const side of [-1, 1]) {
      line(0, 0.425 * side, 0.999, 0.15, online ? '#405785' : '#e8dfcf', 0.042);
      line(0, 0.341 * side, 1, 0.021, online ? neon : white, 0.031);
      line(side * 0.25, 0, 0.232, 0.023, online ? pink : '#ffda85', 0.03);
    }
    if (Math.abs((i === 5 ? j : i) - 5) === 1)
      for (let a = -3; a <= 3; a++)
        line(i === 4 || j === 4 ? 0.315 : -0.315, a * 0.089, 0.224, 0.044, online ? '#77a2da' : white, 0.036);
  }
  const heightOf = (b) => Math.max(0.36, (b.h / (scale * Math.cos(Math.PI / 6))) * (b.build ? 0.59 : 1));
  function tower(b) {
    const { i: x, j: z, k, col } = b,
      H = heightOf(b);
    const accent = online
      ? { app: neon, dev: pink, mkt: gold, sup: '!#86ffbf', rival: b.owned ? '!#67ffbd' : '!#ff6a8a' }[k] ||
        '!#8bbaff'
      : col;
    const wall = online
      ? { app: '#3b4ea9', rival: '#6b316a', srv: '#226d8c', hq: '#6152b6' }[k] || '#334a86'
      : col;
    const trim = online ? '#778ae1' : white;
    const shop = !online && ['app', 'cafe'].includes(k);
    box(online ? '#384d7e' : '#eae1ce', x, 0.055, z, 0.965, 0.106, 0.965);
    if (k === 'ad') {
      for (const a of [-0.3, 0.3]) post(slate, x + a, 0.54, z, 0.036, 1);
    } else {
      box(wall, x, H / 2 + 0.065, z, 0.768, H, 0.768);
      const floors = Math.max(1, Math.floor(H / 0.305));
      for (let a = 0; a < floors; a++) {
        const y = 0.122 + (H * (a + 0.52)) / floors;
        if (eco) {
          const glass = online ? accent : night ? gold : '#70b8dd';
          for (const side of [-1, 1]) {
            box(glass, x + 0.39 * side, y, z, 0.025, 0.129, 0.64);
            box(glass, x, y, z + 0.39 * side, 0.64, 0.129, 0.025);
          }
          continue;
        }
        // Simpler rear glazing keeps all four sides readable while orbiting.
        for (const side of [0, 1]) {
          const strip = (tint, offset, h, w, t) =>
            box(
              tint,
              x - (side ? offset : 0),
              h,
              z - (side ? 0 : offset),
              side ? 0.025 : w,
              t,
              side ? w : 0.025,
            );
          strip(online ? '#101934' : '#36516a', 0.391, y, 0.685, 0.162);
          strip(online ? accent : night ? gold : '#9bdef2', 0.405, y, 0.592, 0.093);
          strip(trim, 0.397, y - 0.108, 0.804, 0.031);
        }
        if (a === 0 && shop) continue;
        for (let side of [0, 1]) {
          const panel = (u, h, w, t, c, offset = 0.391) =>
            box(
              c,
              x + (side ? offset : u),
              h,
              z + (side ? u : offset),
              side ? 0.025 : w,
              t,
              side ? w : 0.025,
            );
          panel(0, y, 0.687, 0.162, online ? '#101934' : '#36516a');
          for (let m = -1; m <= 1; m++) {
            const c = online ? (rnd(a * 6 + m, x + z) > 0.36 ? accent : '#4c62ae') : night ? gold : '#9bdef2';
            panel(m * 0.216, y, 0.172, 0.118, c, 0.405);
          }
          panel(0, y - 0.108, 0.804, 0.031, trim, 0.397);
        }
      }
      box(slate, x, 0.243, z + 0.408, 0.201, 0.29, 0.052);
      box(online ? accent : gold, x, 0.252, z + 0.438, 0.125, 0.174, 0.012);
      if (shop) {
        for (let side of [0, 1]) {
          box(
            '#316382',
            x + side * 0.391,
            0.285,
            z + (1 - side) * 0.391,
            side ? 0.02 : 0.752,
            0.351,
            side ? 0.752 : 0.02,
          );
          for (let a = -3; a <= 3; a++) {
            const u = a * 0.114;
            box(
              a % 2 ? white : col,
              x + (side ? 0.431 : u),
              0.504,
              z + (side ? u : 0.431),
              side ? 0.176 : 0.113,
              0.115,
              side ? 0.113 : 0.176,
            );
            if (a % 2 === 0)
              box(white, x + (side ? 0.412 : u), 0.297, z + (side ? u : 0.412), 0.018, 0.326, 0.018);
          }
        }
      }
      if (!online && ['srv', 'store'].includes(k))
        for (let n = 0; n < 5; n++) box('#e1e9ec', x, 0.15 + n * 0.078, z + 0.428, 0.544, 0.066, 0.035);
      box(trim, x, H + 0.073, z, 0.859, 0.077, 0.859);
      box(online ? accent : wall, x, H + 0.12, z, 0.787, 0.04, 0.787);
      box(online ? '#1b2953' : '#eee5d9', x, H + 0.154, z, 0.65, 0.048, 0.65);
      if (online) for (let a of [-1, 1]) box(accent, x + 0.379 * a, H * 0.5 + 0.09, z + 0.39, 0.023, H, 0.02);
    }
    const y = H + 0.178;
    if (k === 'hq' || k === 'rival') {
      post(trim, x, y + 0.216, z, 0.021, 0.468);
      box(b.owned ? '#17ba94' : col, x + 0.145, y + 0.35, z, 0.292, 0.176, 0.027);
      box(white, x + 0.129, y + 0.35, z + 0.017, 0.134, 0.033, 0.014);
    } else if (k === 'app' && online) {
      fixed.add('gem', neon, x, y + 0.325, z, 0.227, 0.32, 0.227);
      post('#8768ff', x, y + 0.03, z, 0.252, 0.065);
    } else if (shop) {
      box(col, x, y + 0.156, z, 0.38, 0.305, 0.153, Math.PI / 4);
      for (const a of [-1, 1]) post(slate, x + a * 0.082, y + 0.338, z - a * 0.082, 0.017, 0.122);
      box(slate, x, y + 0.391, z, 0.239, 0.029, 0.032, Math.PI / 4);
    } else if (k === 'ad' || k === 'mkt') {
      const h = k === 'ad' ? 0.77 : y + 0.274;
      post(slate, x, h - 0.183, z, 0.029, 0.45);
      box(online ? '#1a183c' : white, x, h, z, 0.83, 0.4, 0.061, Math.PI / 4);
      for (let n = 0; n < 4; n++) {
        const dx = (n - 1.5) * 0.108;
        box(
          ['#f47268', '#f4b837', '#7c74ff', '#19d8b5'][n],
          x + dx + 0.028,
          h - 0.095 + n * 0.035,
          z - dx + 0.028,
          0.112,
          0.09 + n * 0.075,
          0.028,
          Math.PI / 4,
        );
      }
    } else if (k === 'dev' || k === 'work') {
      for (let a of [-1, 1]) {
        post(slate, x + 0.148 * a, y + 0.132, z, 0.075, 0.29);
        post(online ? pink : '#ff8a44', x + 0.148 * a, y + 0.287, z, 0.09, 0.05);
      }
    } else if (k === 'srv' && online) {
      for (let a = -1; a <= 1; a++) {
        box('#171e46', x, y + 0.057 + a * 0.117 + 0.117, z, 0.495, 0.094, 0.434);
        box(neon, x, y + 0.057 + a * 0.117 + 0.117, z + 0.22, 0.373, 0.025, 0.01);
      }
    } else if (k === 'sup') {
      box(online ? neon : white, x, y + 0.12, z, 0.394, 0.22, 0.276);
      box(col, x, y + 0.125, z, 0.074, 0.241, 0.298);
    } else if (b.h > 37) {
      box(online ? '#4c67af' : '#a4abb8', x - 0.11, y + 0.063, z, 0.305, 0.144, 0.227);
      post(slate, x + 0.169, y + 0.16, z - 0.133, 0.013, 0.32);
      post(online ? neon : gold, x + 0.169, y + 0.334, z - 0.133, 0.032, 0.055);
    }
  }
  function cottage(x, z) {
    const c = ['#ff9674', '#fdb850', '#42aeaa', '#9784d9'][Math.floor(rnd(x, z) * 4)];
    box('#fff1d3', x, 0.254, z, 0.626, 0.476, 0.634);
    for (let a of [-1, 1]) {
      box(c, x + 0.172 * a, 0.569, z, 0.444, 0.086, 0.765, 0, -a * 0.533);
      box('#37668c', x + 0.158 * a, 0.265, z + 0.318, 0.124, 0.162, 0.036);
      box(night ? gold : '#93d9ee', x + 0.319, 0.276, z + 0.165 * a, 0.027, 0.15, 0.14);
    }
    box(c, x, 0.174, z + 0.327, 0.121, 0.296, 0.041);
    box('#bb6e51', x + 0.141, 0.692, z - 0.19, 0.103, 0.225, 0.129);
  }
  function build(data) {
    eco = data.eco;
    renderer.shadowMap.enabled = !eco;
    fixed.reset();
    online = data.online;
    level = data.level;
    night = data.night;
    sun.color.set(online ? '#a2beff' : night ? '#ffbd83' : '#fff0d9');
    sun.intensity = online ? 1.8 : 2.2;
    sky.color.set(online ? '#bdc8ff' : '#fffffb');
    sky.groundColor.set(online ? '#827ace' : '#e1e6f5');
    const used = new Set(data.blocks.map((b) => b.i + ',' + b.j));
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        const key = i + ',' + j,
          pond = data.pond.includes(key);
        tile(i, j, pond);
        if (pond || i === 5 || j === 5 || used.has(key)) continue;
        if (data.houses.includes(key)) {
          if (online) tower({ i, j, k: 'district', h: 14 + level * 3 + rnd(i, j) * 12, col: '#5875d2' });
          else cottage(i, j);
          continue;
        }
        if (data.lamps.includes(key)) {
          post(slate, i, 0.284, j, 0.024, 0.568);
          post(online ? neon : gold, i, 0.588, j, 0.076, 0.135);
          post(slate, i, 0.674, j, 0.096, 0.039);
          continue;
        }
        if (i === 7 && j === 7) {
          post(online ? '#4e519b' : '#efd8ad', i, 0.069, j, 0.44, 0.125);
          post(online ? '#4276ea' : '#48c4e9', i, 0.142, j, 0.361, 0.032);
          post(online ? neon : white, i, 0.238, j, 0.058, 0.21);
          post(online ? pink : white, i, 0.337, j, 0.212, 0.049);
          fixed.add(online ? 'gem' : 'sphere', online ? neon : '#78eafa', i, 0.492, j, 0.105, 0.15, 0.105);
          continue;
        }
        if (online && (i === 4 || j === 4)) {
          box('#326896', i, 0.009, j, i === 4 ? 0.032 : 0.992, 0.012, i === 4 ? 0.992 : 0.032);
          post(neon, i, 0.024, j, 0.075, 0.02);
        }
        const r = rnd(i + 1, j + 1);
        if (!online && r > 0.63 && level >= 1) {
          for (let a of [-1, 1]) box(slate, i + 0.166 * a, 0.072, j, 0.04, 0.142, 0.129);
          box('#c3744e', i, 0.153, j, 0.54, 0.066, 0.18);
          box('#e69851', i, 0.255, j - 0.074, 0.54, 0.151, 0.05);
          for (let a of [-1, 1])
            fixed.add('sphere', '#40a067', i + 0.357 * a, 0.114, j - 0.183, 0.114, 0.124, 0.138);
        }
        if (r < 0.62) tree(i - 0.083, j + 0.037, 0.75 + r * 0.62, r < 0.32);
        if (r > 0.83 && level >= 2) tree(i + 0.19, j - 0.19, 0.63, true);
        if (eco) continue;
        for (let a = 0; a < 3; a++) {
          const x = i + 0.32 - a * 0.115,
            z = j + 0.31;
          if (online) box(a === 0 ? neon : '#466797', x, 0.023, z, 0.062, 0.015, 0.061);
          else fixed.add('sphere', a === 1 ? '#ffa28a' : '#fff8b2', x, 0.042, z, 0.039, 0.041, 0.039);
        }
      }
    for (const right of [false, true])
      for (let row = 1; row <= Math.floor((level + (right ? 0 : 1)) / 2); row++)
        for (let n = row - 1; n <= 10 - row; n++) {
          const i = right ? n : -row,
            j = right ? -row : n;
          tile(i, j, false);
          if (n === 5) continue;
          if (n === row - 1 || n === 10 - row || n === 4) tree(i, j, 0.92, true);
          else if (!online && row === 1) cottage(i, j);
          else
            tower({
              i,
              j,
              k: 'district',
              col: ['#58a6c2', '#ab99d1', '#ef9f68'][n % 3],
              h: Math.min(30 + row * 11 + rnd(i, j) * 28, 33 + 14 * (i + j)),
            });
        }
    data.blocks.forEach(tower);
    fixed.flush();
    renderer.shadowMap.needsUpdate = true;
  }
  function animate(moving, time) {
    actors.reset();
    for (const m of moving) {
      const { i: x, j: z, col: c } = m;
      if (m.person) {
        if (eco) {
          actors.add('box', c, x, 0.16, z, 0.13, 0.245, 0.1);
          actors.add('sphere', '#ffcb99', x, 0.335, z, 0.083, 0.09, 0.08);
          continue;
        }
        const swing = Math.sin(time * 8 + m.ph) * 0.033;
        for (let a of [-1, 1])
          actors.add('box', '#3b4361', x + a * 0.03, 0.106, z + swing * a, 0.045, 0.114, 0.048);
        actors.add('box', c, x, 0.213, z, 0.128, 0.137, 0.09);
        actors.add('sphere', '#ffcb99', x, 0.333, z, 0.076, 0.077, 0.073);
        actors.add('sphere', m.hair || slate, x, 0.375, z, 0.079, 0.052, 0.076);
      } else if (m.packet) actors.add('sphere', neon, x, 0.23, z, 0.069, 0.069, 0.069);
      else {
        const turn = m.flip ?? m.ax;
        const car = (color, u, y, v, w, h, d) =>
          actors.add('box', color, x + (turn ? v : u), y, z + (turn ? u : v), turn ? d : w, h, turn ? w : d);
        car(c || white, 0, 0.139, 0, 0.456, 0.138, 0.223);
        car('#314064', 0, 0.235, 0, 0.264, 0.092, 0.193);
        if (eco) continue;
        car(c || white, 0, 0.285, 0, 0.219, 0.033, 0.192);
        for (let a of [-1, 1]) {
          car(gold, (m.direction || m.dir || 1) * 0.23, 0.148, a * 0.069, 0.013, 0.051, 0.049);
          for (let b of [-1, 1]) car('#24233a', a * 0.14, 0.086, b * 0.112, 0.093, 0.092, 0.027);
        }
      }
    }
    actors.flush();
  }
  const point = new T.Vector3(),
    caster = new T.Raycaster(),
    bounds = new T.Box3();
  function project(i, j, h = 0) {
    point.set(i, h, j).project(camera);
    return [(point.x + 1) * 480, (1 - point.y) * 300];
  }
  function pick(x, y, blocks) {
    caster.setFromCamera({ x: x / 480 - 1, y: 1 - y / 300 }, camera);
    let near = Infinity,
      hit = -1;
    blocks.forEach((b, index) => {
      bounds.min.set(b.i - 0.41, 0, b.j - 0.41);
      bounds.max.set(b.i + 0.41, b.k === 'ad' ? 1.15 : heightOf(b) + 0.2, b.j + 0.41);
      if (!caster.ray.intersectBox(bounds, point)) return;
      const distance = point.distanceToSquared(caster.ray.origin);
      if (distance < near) {
        near = distance;
        hit = index;
      }
    });
    return hit;
  }
  return (ctx, data, moving, time, { angle, tilt, zoom, x, y }) => {
    if (renderer.getContext().isContextLost()) throw Error('WebGL context lost');
    const w = Math.min(data.eco ? 640 : 1440, ctx.canvas.width);
    const key = data.key;
    const tick = [key, w, angle, tilt, zoom, x, y, time].join(':');
    if (lastFrame !== tick) {
      if (cached.width !== w) {
        cached.width = w;
        cached.height = Math.round(w * 0.625);
        renderer.setSize(w, cached.height, false);
      }
      if (key !== lastKey) {
        build(data);
        lastKey = key;
      }
      const radius = 21 * Math.cos(tilt);
      camera.position.set(
        4.5 + Math.sin(angle) * radius,
        21 * Math.sin(tilt),
        4.5 + Math.cos(angle) * radius,
      );
      camera.left = (-480 - x) / scale;
      camera.right = (480 - x) / scale;
      camera.top = (300 + y) / scale;
      camera.bottom = (-300 + y) / scale;
      camera.lookAt(4.5, 0, 4.5);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      animate(moving, time);
      renderer.render(scene, camera);
      const copy = cached.getContext('2d');
      copy.clearRect(0, 0, w, cached.height);
      copy.drawImage(renderer.domElement, 0, 0);
      lastFrame = tick;
    }
    ctx.drawImage(cached, 0, 0, 960, 600);
    return { project, heightOf, pick: (x, y) => pick(x, y, data.blocks) };
  };
}
