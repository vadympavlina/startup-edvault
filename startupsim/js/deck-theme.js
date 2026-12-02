// Симулятор стартапу · кольори презентації з брендингу учня: з головного й другого кольору логотипу виходить повний набір
// відтінків із гарантованим контрастом. Чисті функції без DOM, щоб їх можна було перевірити тестом.
export const HEX = /^#[0-9a-f]{6}$/i;
export const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const lum = h => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, [r, g, b] = hx(h); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function hue(h, shift) { // другий колір, якщо учень обрав лише один: сусідній відтінок
  const [r, g, b] = hx(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  let H = 0; if (d) H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H = (H * 60 + 360 + shift) % 360;
  const S = d ? d / (1 - Math.abs(2 * l - 1)) : 0, C = (1 - Math.abs(2 * Math.max(.45, Math.min(.6, l)) - 1)) * Math.max(.55, S), X = C * (1 - Math.abs((H / 60) % 2 - 1)), m = Math.max(.45, Math.min(.6, l)) - C / 2;
  const [R, G, B] = H < 60 ? [C, X, 0] : H < 120 ? [X, C, 0] : H < 180 ? [0, C, X] : H < 240 ? [0, X, C] : H < 300 ? [X, 0, C] : [C, 0, X];
  return '#' + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
// Повертає повний набір кольорів презентації; кожна пара «текст на тлі» має контраст щонайменше 4.5
export function themeOf(c1, c2) {
  const A = HEX.test(c1 || '') ? c1.toLowerCase() : '#4f46e5', B = HEX.test(c2 || '') ? c2.toLowerCase() : hue(A, 38);
  let ink = mix(A, '#000000', .8); if (lum(ink) > .05) ink = mix(A, '#000000', .92);
  const paper = mix('#fbfaf6', A, .05);
  let k = .74, mk = mix(A, '#ffffff', k); while (contrast(ink, mk) < 7 && k < .95) { k += .04; mk = mix(A, '#ffffff', k); }
  // колір бейджів: якщо ні білий, ні чорнило не читаються на ньому (середній сірий), зсуваємо колір до світлішого чи темнішого
  let acc = B; for (let i = 0; i < 12 && Math.max(contrast('#ffffff', acc), contrast(ink, acc)) < 4.5; i++) acc = contrast('#ffffff', acc) >= contrast(ink, acc) ? mix(acc, '#000000', .12) : mix(acc, '#ffffff', .12);
  const accInk = contrast('#ffffff', acc) >= contrast(ink, acc) ? '#ffffff' : ink;
  let n1 = mix(B, '#ffffff', .7), n2 = mix(A, '#ffffff', .82);
  let hand = mix(A, '#000000', .12); while (contrast(hand, paper) < 4.5 && lum(hand) > 0) hand = mix(hand, '#000000', .2);
  return { c1: A, c2: B, ink, paper, mk, acc, accInk, n1, n2, hand, grey: mix(ink, '#ffffff', .62), line: mix(ink, '#ffffff', .86) };
}

