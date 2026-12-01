// Симулятор стартапу · фінальний екран-підсумок: оцінка, графіки гри, ключові моменти, рішення, досягнення, поради.
// finaleData — чиста функція від стану гри (її можна перевірити тестом), finaleHtml і finaleImage лише показують дані.
import { ACHIEVEMENTS } from './data.js';
import { money, pct, plural, sum, WEEKS } from './sim.js';
import { esc } from './ui.js';

const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const GRADES = [[85, 'A', 'Видатний результат'], [70, 'B', 'Сильна компанія'], [55, 'C', 'Гідна спроба'], [40, 'D', 'Є над чим працювати'], [0, 'E', 'Важкий, але корисний досвід']];
const KEY_LOG = /Запущено першу версію|Найнято|Залучено|Грант|Зареєстровано|Модель монетизації|Новий цільовий сегмент|Відкрито|друга точка|Скасовано|Продано/i;

export function finaleData(S) {
  const s = S.s, o = s.over || { kind: 'time', week: s.week }, h = s.history, last = h.at(-1) || {};
  const weeks = o.week || s.week;
  const val = S.valuation(), stake = S.stake();
  const profitWeeks = h.filter(x => x.rev > x.cost).length, tail = h.slice(-26);
  const profitShare = tail.length ? tail.filter(x => x.rev > x.cost).length / tail.length : 0;
  const letters = s.inbox.filter(m => m.choices), answered = letters.filter(m => m.chosen != null && m.chosen >= 0), missed = letters.filter(m => m.chosen === -1);
  const achKeys = Object.keys(s.ach || {}).filter(k => ACHIEVEMENTS[k]), nAll = Object.keys(ACHIEVEMENTS).length;
  const nps = last.nps ?? 0, paid = S.paidUsers(), users = S.activeUsers();
  const hw = S.I.kind === 'hardware' || s.flags.format === 'physical';

  const scores = [
    { k: 'Виживання', v: o.kind === 'bankrupt' ? Math.round(clamp(weeks / WEEKS * 50)) : o.kind === 'stopped' ? Math.round(clamp(weeks / WEEKS * 100)) : 100, d: o.kind === 'bankrupt' ? `Компанія працювала ${weeks} із ${WEEKS} тижнів.` : o.kind === 'stopped' ? `Ви завершили симуляцію на ${weeks}-му тижні із ${WEEKS}.` : o.kind === 'sold' ? 'Ви довели компанію до продажу.' : `Компанія дожила до кінця ${WEEKS} тижнів.` },
    { k: 'Клієнти', v: Math.round(clamp(Math.log10(1 + (hw ? Math.max(paid, (last.units || 0) * 4) : paid)) / Math.log10(301) * 100)), d: `${paid} платних із ${users} активних.` },
    { k: 'Гроші', v: Math.round(clamp(profitShare * 70 + (s.cash > 0 ? 30 * clamp(s.cash / Math.max(100000, S.fixedCosts() * 26), 0, 1) : 0))), d: `${profitWeeks} прибуткових тижнів, на рахунку ${money(s.cash)}.` },
    { k: 'Продукт і команда', v: Math.round(clamp((clamp((nps + 100) / 2) + clamp(last.quality || 0) + clamp(s.team.length * 25)) / 3)), d: `NPS ${nps}, якість ${Math.round(last.quality || 0)}%, у команді ${s.team.length + 1} ${plural(s.team.length + 1, 'людина', 'людини', 'людей')}.` },
    { k: 'Рішення', v: Math.round(clamp((letters.length ? answered.length / letters.length : 1) * 60 + achKeys.length / nAll * 40)), d: `Відповіли на ${answered.length} із ${letters.length} листів, ${achKeys.length} із ${nAll} досягнень.` },
  ];
  const W = [.25, .25, .2, .15, .15];
  const total = Math.round(scores.reduce((a, x, i) => a + x.v * W[i], 0) + (o.kind === 'sold' ? 6 : 0));
  const score = Math.min(100, total), grade = GRADES.find(g => score >= g[0]);

  const moments = [];
  for (const k of achKeys) moments.push({ w: s.ach[k], t: ACHIEVEMENTS[k].t, d: ACHIEVEMENTS[k].d, a: true });
  for (const j of s.journal) if (KEY_LOG.test(j.t)) moments.push({ w: j.w + 1, t: j.t });
  moments.sort((a, b) => a.w - b.w);
  const decisions = answered.slice(-6).map(m => ({ w: (m.week ?? 0) + 1, t: m.title, c: m.choices[m.chosen], r: m.result || '' }));

  const adv = [];
  const burn = h.length ? sum(h.map(x => x.cost)) / h.length : 0, rev = h.length ? sum(h.map(x => x.rev)) / h.length : 0;
  if (!s.product.launched) adv.push('Продукт так і не вийшов у світ. Запускайте першу версію раніше, нехай і з мінімумом функцій: реальні клієнти навчать більше за план.');
  else if (s.product.launchWeek > 24) adv.push(`Запуск відбувся на ${s.product.launchWeek}-му тижні. Раніший запуск дав би більше даних і клієнтів, поки ще були гроші.`);
  if (o.kind === 'bankrupt') adv.push(rev < burn * .5 ? 'Витрати сильно випереджали виручку. Раніше дивіться на щотижневий «горіння грошей» і скорочуйте те, що не приносить клієнтів.' : 'Гроші закінчилися раніше, ніж виручка їх наздогнала. Збережіть запас на 4–6 місяців або залучіть кошти заздалегідь.');
  if (missed.length >= 2) adv.push(`Ви пропустили ${missed.length} листів із рішенням. Мовчання теж рішення, і воно рідко найкраще.`);
  if (nps < 20 && s.product.launched) adv.push('Клієнти не в захваті від продукту (низький NPS). Частіше розмовляйте з ними й виправляйте те, що їх засмучує, перш ніж витрачати на рекламу.');
  if (profitShare === 0 && o.kind !== 'bankrupt') adv.push('Жодного прибуткового тижня наприкінці гри. Перегляньте ціни й витрати: чи платять клієнти достатньо за те, що вони отримують?');
  if (s.team.length === 0 && weeks > 30) adv.push('Ви так і працювали сам(а). Перша людина в команді часто прискорює компанію більше, ніж ще одна година вашої роботи.');
  if (o.kind === 'time' && s.cash > S.fixedCosts() * 40 && paid < 50) adv.push('Грошей багато, а клієнтів мало: вкладайте в маркетинг і продаж, а не тримайте запас без діла.');
  if (!adv.length) adv.push(o.kind === 'sold' ? 'Вдалий вихід. Наступного разу порівняйте пропозиції кількох покупців, щоб продати вигідніше.' : 'Чудова гра. Спробуйте іншу ідею або формат бізнесу й подивіться, що зміниться.');

  const series = (f) => h.map(x => ({ w: x.week + 1, v: f(x) }));
  // виручка й витрати: середнє за 4 тижні, щоб один разовий платіж не заглушав решту лінії
  const avg4 = (f) => h.map((x, i) => { const a = h.slice(Math.max(0, i - 3), i + 1); return { w: x.week + 1, v: Math.round(sum(a.map(f)) / a.length) }; });
  return { kind: o.kind, weeks, company: s.company.name, founder: s.founder.name, group: s.founder.group || '', idea: S.I.t, hw,
    score, grade: grade[1], gradeText: grade[2], scores, val, stake, cash: s.cash, paid, users, mrr: S.mrr(), team: s.team.length + 1, ach: achKeys.length, achAll: nAll, letters: letters.length,
    charts: { cash: series(x => x.cash), rev: avg4(x => x.rev), cost: avg4(x => x.cost), users: series(x => x.users), paid: series(x => x.paid) },
    moments: moments.slice(0, 12), decisions, advice: adv.slice(0, 4), achList: Object.keys(ACHIEVEMENTS).map(k => ({ k, ...ACHIEVEMENTS[k], got: s.ach?.[k] || 0 })) };
}

const HEAD = {
  bankrupt: d => ['Компанія закрилася', `Через ${d.weeks} ${plural(d.weeks, 'тиждень', 'тижні', 'тижнів')} гроші закінчилися. Це трапляється з більшістю стартапів: помилки в симуляції нічого не коштують, а вчать так само.`],
  sold: d => ['Компанію продано!', `Ви продали «${d.company}». Ваша частка ${pct(d.stake, 1)} принесла ${money(d.val * d.stake)} за оцінки ${money(d.val)}. Успішний вихід!`],
  stopped: d => ['Симуляцію завершено', `Ви самі завершили симуляцію на ${d.weeks}-му тижні. Компанія жива: оцінка ${money(d.val)}, ваша частка ${pct(d.stake, 1)} ≈ ${money(d.val * d.stake)}.`],
  time: d => ['Два роки позаду', `Компанія жива. Оцінка ${money(d.val)}, ваша частка ${pct(d.stake, 1)} ≈ ${money(d.val * d.stake)}.`],
};
export const finaleHead = d => HEAD[d.kind](d);

// SVG-лінії: одна чи кілька серій на спільній осі
function chart(series, colors, labels, { fmt = String, h = 150 } = {}) {
  const W = 520, P = { l: 52, r: 10, t: 10, b: 24 }, pts = series.flat();
  if (pts.length < 2) return '<p class="sm muted">Замало даних для графіка.</p>';
  const x0 = Math.min(...pts.map(p => p.w)), x1 = Math.max(...pts.map(p => p.w)) || 1, lo = Math.min(0, ...pts.map(p => p.v)), hi = Math.max(1, ...pts.map(p => p.v));
  const X = w => P.l + (w - x0) / Math.max(1, x1 - x0) * (W - P.l - P.r), Y = v => P.t + (1 - (v - lo) / (hi - lo)) * (h - P.t - P.b);
  const paths = series.map((s, i) => `<polyline fill="none" stroke="${colors[i]}" stroke-width="2.4" stroke-linejoin="round" points="${s.map(p => `${X(p.w).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>`).join('');
  const zero = lo < 0 ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line-4)" stroke-dasharray="4 4"/>` : '';
  return `<svg class="fin-chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(labels.join(', '))}"><line x1="${P.l}" x2="${W - P.r}" y1="${h - P.b}" y2="${h - P.b}" stroke="var(--line)"/>${zero}
    <text x="${P.l - 6}" y="${P.t + 8}" text-anchor="end" font-size="11" fill="var(--tx3)">${esc(fmt(hi))}</text><text x="${P.l - 6}" y="${h - P.b}" text-anchor="end" font-size="11" fill="var(--tx3)">${esc(fmt(lo))}</text>
    <text x="${P.l}" y="${h - 6}" font-size="11" fill="var(--tx3)">тиждень ${x0}</text><text x="${W - P.r}" y="${h - 6}" text-anchor="end" font-size="11" fill="var(--tx3)">${x1}</text>${paths}</svg>
    <div class="fin-leg">${labels.map((l, i) => `<span><i style="background:${colors[i]}"></i>${esc(l)}</span>`).join('')}</div>`;
}
const short = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1).replace('.', ',') + ' млн' : a >= 1e3 ? Math.round(a / 1e3) + ' тис.' : Math.round(a)); };

export function finaleHtml(d) {
  const [title, text] = finaleHead(d);
  return `<div class="fin">
    <header class="fin-top"><div class="fin-grade g${d.grade}" aria-label="Оцінка ${d.grade}"><b>${d.grade}</b><span>${d.score}/100</span></div>
      <div class="fin-who"><p class="fin-co">${esc(d.company)}</p><p class="sm muted">${esc(d.founder)}${d.group ? ' · ' + esc(d.group) : ''} · ідея «${esc(d.idea)}»</p><p class="fin-gt">${esc(d.gradeText)}</p><p class="fin-lead">${esc(text)}</p></div></header>
    <section class="fin-kpi" aria-label="Підсумок у цифрах">${[['Тижнів гри', d.weeks], ['Оцінка компанії', d.kind === 'bankrupt' ? '—' : money(d.val)], ['Ваша частка', d.kind === 'bankrupt' ? '—' : pct(d.stake, 1)], ['На рахунку', money(d.cash)], [d.hw ? 'Постійних покупців' : 'Платних клієнтів', d.paid], ['Команда', d.team]].map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</section>
    <section class="fin-grid"><div class="fin-card"><h3>Оцінка за напрямами</h3>${d.scores.map(x => `<div class="fin-bar"><div><b>${esc(x.k)}</b><span>${x.v}</span></div><div class="fin-track"><i style="width:${x.v}%"></i></div><small>${esc(x.d)}</small></div>`).join('')}</div>
      <div class="fin-card"><h3>Гроші на рахунку</h3>${chart([d.charts.cash], ['#4f46e5'], ['Гроші'], { fmt: short })}<h3>Виручка й витрати за тиждень <small class="muted">(середнє за 4 тижні)</small></h3>${chart([d.charts.rev, d.charts.cost], ['#16a34a', '#ef4444'], ['Виручка', 'Витрати'], { fmt: short })}<h3>Клієнти</h3>${chart([d.charts.users, d.charts.paid], ['#0ea5e9', '#f59e0b'], ['Активні', 'Платні'], {})}</div></section>
    <section class="fin-grid"><div class="fin-card"><h3>Ключові моменти</h3>${d.moments.length ? `<ol class="fin-tl">${d.moments.map(m => `<li><span>Тиждень ${m.w}</span><b>${esc(m.t)}</b>${m.d ? `<small>${esc(m.d)}</small>` : ''}</li>`).join('')}</ol>` : '<p class="sm muted">Подій поки немає.</p>'}</div>
      <div class="fin-card"><h3>Ваші рішення</h3>${d.decisions.length ? `<ul class="fin-dec">${d.decisions.map(m => `<li><b>${esc(m.t)}</b><span>Ви обрали: ${esc(m.c)}</span>${m.r ? `<small>${esc(m.r)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="sm muted">Листів із вибором не було.</p>'}
      <h3>Досягнення: ${d.ach} із ${d.achAll}</h3><ul class="fin-ach">${d.achList.map(a => `<li class="${a.got ? 'on' : ''}" title="${esc(a.d)}">${esc(a.t)}</li>`).join('')}</ul></div></section>
    <section class="fin-card fin-adv"><h3>Що можна було зробити інакше</h3><ul>${d.advice.map(a => `<li>${esc(a)}</li>`).join('')}</ul></section>
    <p class="sm muted">Збережіть результат у файл або завантажте картинку: її можна здати викладачеві.</p>
    <div class="row end gap wrap fin-act"><button class="btn" data-act-end="new">Нова гра</button><button class="btn" data-act-end="file">Зберегти у файл</button><button class="btn" data-act-end="image">Картинка 16:9</button><button class="btn primary" data-act-end="deck">Завантажити презентацію</button><button class="btn" data-act-end="report">Звіт для викладача</button></div></div>`;
}

/* ═════════ картинка 16:9 ═════════ */
const F = (w, s) => `${w} ${s}px 'Golos Text', system-ui, sans-serif`;
function wrap(x, text, mx, my, w, lh, max = 3) {
  const words = String(text).split(/\s+/); let line = '', n = 0;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w && line) { x.fillText(line, mx, my + n * lh); n++; line = wd; if (n >= max) return n; } else line = t; }
  if (line && n < max) { x.fillText(line, mx, my + n * lh); n++; }
  return n;
}
function lineChart(x, series, colors, bx, by, bw, bh, title) {
  x.fillStyle = '#4b5563'; x.font = F(600, 16); x.fillText(title, bx, by - 8);
  const pts = series.flat(); x.strokeStyle = '#e6e8ef'; x.lineWidth = 1; x.strokeRect(bx, by, bw, bh);
  if (pts.length < 2) return;
  const x0 = Math.min(...pts.map(p => p.w)), x1 = Math.max(...pts.map(p => p.w)), lo = Math.min(0, ...pts.map(p => p.v)), hi = Math.max(1, ...pts.map(p => p.v));
  const X = w => bx + 8 + (w - x0) / Math.max(1, x1 - x0) * (bw - 16), Y = v => by + bh - 8 - (v - lo) / (hi - lo) * (bh - 16);
  series.forEach((s, i) => { x.strokeStyle = colors[i]; x.lineWidth = 3; x.beginPath(); s.forEach((p, k) => (k ? x.lineTo(X(p.w), Y(p.v)) : x.moveTo(X(p.w), Y(p.v)))); x.stroke(); });
  x.fillStyle = '#9ca3af'; x.font = F(500, 12); x.fillText(short(hi), bx + 10, by + 16); x.fillText('тиждень ' + x0 + ' — ' + x1, bx, by + bh + 18);
}
export function finaleImage(d) {
  const W = 1920, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const GC = { A: '#16a34a', B: '#4f46e5', C: '#f59e0b', D: '#f97316', E: '#ef4444' };
  const [title, text] = finaleHead(d);
  x.fillStyle = '#f5f6fa'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.fillRect(32, 32, W - 64, H - 64);
  x.fillStyle = GC[d.grade]; x.fillRect(32, 32, W - 64, 10);
  x.beginPath(); x.arc(150, 170, 74, 0, Math.PI * 2); x.fillStyle = GC[d.grade]; x.fill();
  x.fillStyle = '#fff'; x.font = F(800, 84); x.textAlign = 'center'; x.fillText(d.grade, 150, 198); x.font = F(600, 18); x.fillText(`${d.score}/100`, 150, 228); x.textAlign = 'left';
  x.fillStyle = '#111827'; x.font = F(800, 44); x.fillText(title, 264, 120);
  x.fillStyle = '#4b5563'; x.font = F(600, 24); x.fillText(`${d.company} · ${d.founder}${d.group ? ' · ' + d.group : ''}`, 264, 160);
  x.font = F(400, 20); x.fillStyle = '#6b7280'; wrap(x, `Ідея «${d.idea}». ${text}`, 264, 196, 1000, 28, 2);
  [['Тижнів', d.weeks], ['Оцінка', d.kind === 'bankrupt' ? '—' : money(d.val)], ['Ваша частка', d.kind === 'bankrupt' ? '—' : pct(d.stake, 1)], [d.hw ? 'Постійних покупців' : 'Платних клієнтів', d.paid]].forEach(([k, v], i) => {
    const bx = 1290 + (i % 2) * 300, by = 70 + Math.floor(i / 2) * 94; x.fillStyle = '#f3f4f8'; x.beginPath(); x.roundRect(bx, by, 284, 80, 14); x.fill();
    x.fillStyle = '#6b7280'; x.font = F(600, 14); x.fillText(k, bx + 16, by + 26); x.fillStyle = '#111827'; x.font = F(800, 28); x.fillText(String(v), bx + 16, by + 62);
  });
  // оцінки напрямів
  x.fillStyle = '#111827'; x.font = F(800, 22); x.fillText('Оцінка за напрямами', 64, 300);
  d.scores.forEach((sc, i) => { const y = 340 + i * 78; x.fillStyle = '#111827'; x.font = F(600, 18); x.fillText(sc.k, 64, y); x.textAlign = 'right'; x.fillText(String(sc.v), 560, y); x.textAlign = 'left';
    x.fillStyle = '#eef0f5'; x.beginPath(); x.roundRect(64, y + 10, 496, 12, 6); x.fill(); x.fillStyle = GC[d.grade]; x.beginPath(); x.roundRect(64, y + 10, Math.max(8, 496 * sc.v / 100), 12, 6); x.fill();
    x.fillStyle = '#6b7280'; x.font = F(400, 14); x.fillText(sc.d.length > 62 ? sc.d.slice(0, 60) + '…' : sc.d, 64, y + 42); });
  // графіки
  lineChart(x, [d.charts.cash], ['#4f46e5'], 640, 330, 600, 200, 'Гроші на рахунку');
  lineChart(x, [d.charts.rev, d.charts.cost], ['#16a34a', '#ef4444'], 1290, 330, 580, 200, 'Виручка (зелена) і витрати (червона), середнє за 4 тижні');
  lineChart(x, [d.charts.users, d.charts.paid], ['#0ea5e9', '#f59e0b'], 640, 590, 600, 200, 'Клієнти: активні (блакитна), платні (жовта)');
  // досягнення
  x.fillStyle = '#111827'; x.font = F(800, 22); x.fillText(`Досягнення: ${d.ach} із ${d.achAll}`, 1290, 600);
  let ax = 1290, ay = 632; x.font = F(600, 15);
  d.achList.forEach(a => { const w = x.measureText(a.t).width + 24; if (ax + w > 1870) { ax = 1290; ay += 38; } x.fillStyle = a.got ? '#ecfdf3' : '#f3f4f8'; x.beginPath(); x.roundRect(ax, ay, w, 30, 15); x.fill(); x.fillStyle = a.got ? '#15703c' : '#9ca3af'; x.fillText(a.t, ax + 12, ay + 21); ax += w + 8; });
  // поради
  x.fillStyle = '#111827'; x.font = F(800, 22); x.fillText('Що можна було зробити інакше', 64, 836);
  x.fillStyle = '#374151'; x.font = F(400, 19); let ay2 = 874;
  d.advice.forEach(a => { x.fillStyle = GC[d.grade]; x.fillRect(64, ay2 - 15, 5, 22); x.fillStyle = '#374151'; ay2 += wrap(x, a, 84, ay2, 1740, 26, 2) * 26 + 12; });
  x.fillStyle = '#9ca3af'; x.font = F(500, 14); x.fillText('Edvault · Симулятор стартапу · ' + new Date().toLocaleDateString('uk-UA', { dateStyle: 'long' }), 64, H - 48);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
