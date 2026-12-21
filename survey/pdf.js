// Аркуші А4. Вимірюємо текст і друкуємо його тими самими локальними шрифтами.
const W = 800, H = 1132, SCALE = 2.5;
const LEFT = 44, TEXT = 118, RIGHT = W - LEFT, WIDTH = RIGHT - TEXT - 18;
const TOP = 158, BOTTOM = 1050, GAP = 14, LEADING = 24;
const ink = '#1d2433', muted = '#44506a', violet = '#4f46e5';
const titleFont = '700 21px Rubik, sans-serif';
const questionFont = '500 16px "Golos Text", sans-serif';
const answerFont = '400 18px "Golos Text", sans-serif';

function wrap(ctx, text, font) {
  ctx.font = font;
  const lines = [];
  for (const para of text.replace(/\n{3,}/g, '\n\n').split('\n')) {
    let line = '';
    for (const word of para.trim().split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= WIDTH) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (ctx.measureText(line + ch).width > WIDTH) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Переносимо картку цілком. Якщо відповідь довша за аркуш, повторюємо назву та запитання.
function layout(ctx, items) {
  const pages = [[]];
  let free = BOTTOM - TOP;
  items.forEach((item, i) => {
    const prompt = wrap(ctx, item.prompt, questionFont);
    const answer = wrap(ctx, item.answer, answerFont);
    const head = 71 + prompt.length * 21;
    let continued = false;
    while (answer.length) {
      const heightLeft = head + answer.length * LEADING;
      const fitsOnNewPage = heightLeft <= BOTTOM - TOP;
      const move = heightLeft > free && (fitsOnNewPage || free < head + 4 * LEADING);
      if (pages.at(-1).length >= 5 || move) {
        pages.push([]);
        free = BOTTOM - TOP;
      }
      const space = Math.floor((free - head) / LEADING);
      // Не залишаємо на наступному аркуші лише один рядок відповіді.
      const rows = answer.splice(0, answer.length === space + 1 ? space - 1 : space);
      const height = head + rows.length * LEADING;
      pages.at(-1).push({ ...item, number: i + 1, prompt, rows, continued, height });
      free -= height + GAP;
      continued = true;
    }
  });
  return pages;
}

function draw(ctx, items, page, total, image, date) {
  function box(x, y, width, height, radius, fill, border, line = 1.5) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  }
  function text(value, x, y, font, color = ink) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, W, H);
  box(LEFT, 36, RIGHT - LEFT, 100, 16, '#e7e6ff', ink, 2);
  ctx.save();
  ctx.clip();
  if (image.naturalWidth) ctx.drawImage(image, 516, 28, 244, 114);
  ctx.restore();
  text('ФІНАЛЬНЕ ОПИТУВАННЯ', LEFT + 24, 72, '600 14px Rubik', violet);
  box(LEFT + 23, 102, 320, 10, 3, '#ffe680');
  text('Мій шлях у стартапі', LEFT + 23, 111, '700 33px Rubik');

  const spare = BOTTOM - TOP - items.reduce((n, item) => n + item.height, 0) - GAP * (items.length - 1);
  const pad = Math.min(22, spare / items.length / 2);
  let y = TOP;
  for (const { number, title, fill, prompt, rows, continued, height } of items) {
    const h = height + pad * 2;
    box(LEFT, y, RIGHT - LEFT, h, 15, 'white', '#c7ced9');
    const start = y + pad;
    box(LEFT + 16, start + 14, 41, 41, 10, fill, ink, 2);
    ctx.textAlign = 'center';
    text(String(number).padStart(2, '0'), LEFT + 36.5, start + 41, '700 19px Rubik');
    ctx.textAlign = 'left';
    text(title + (continued ? ' · продовження' : ''), TEXT, start + 32, titleFont);
    let row = start + 57;
    for (const s of prompt) {
      text(s, TEXT, row, questionFont, muted);
      row += 21;
    }
    row += 10;
    for (const s of rows) {
      text(s, TEXT, row, answerFont);
      row += LEADING;
    }
    y += h + GAP;
  }
  box(LEFT, 1072, RIGHT - LEFT, 1.5, 0, '#c7ced9');
  text('Edvault    /    Симулятор стартапу', LEFT, 1100, '600 14px Rubik', muted);
  text(date, 382, 1100, '400 14px "Golos Text"', muted);
  ctx.textAlign = 'right';
  text('Сторінка ' + page + ' з ' + total, RIGHT, 1100, '600 14px Rubik', violet);
  ctx.textAlign = 'left';
}

// PDF 1.4, один JPEG на сторінку. Усі службові рядки ASCII, зсуви xref у байтах.
function documentFile(images, width, height) {
  const parts = [], offsets = [0];
  let size = 0;
  function write(data) {
    parts.push(data);
    size += typeof data === 'string' ? data.length : data.size;
  }
  function object(id, content, stream) {
    offsets[id] = size;
    write(id + ' 0 obj\n<< ' + content);
    if (stream) {
      write(' /Length ' + (stream.size ?? stream.length) + ' >>\nstream\n');
      write(stream);
      write('\nendstream');
    } else write(' >>');
    write('\nendobj\n');
  }
  write('%PDF-1.4\n');
  object(1, '/Type /Catalog /Pages 2 0 R');
  const kids = images.map((_, i) => (3 + 3 * i) + ' 0 R').join(' ');
  object(2, '/Type /Pages /Count ' + images.length + ' /Kids [' + kids + ']');
  images.forEach((image, i) => {
    const id = 3 + 3 * i;
    object(id, '/Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Art ' +
      (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R');
    object(id + 1, '', 'q 595.28 0 0 841.89 0 0 cm /Art Do Q');
    object(id + 2, '/Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', image);
  });
  const start = size;
  write('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const n of offsets.slice(1)) write(String(n).padStart(10, '0') + ' 00000 n \n');
  write('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}

export async function makePDF(items) {
  const image = document.querySelector('.sv-cover img');
  await Promise.allSettled([
    image.decode(),
    ...[titleFont, questionFont, answerFont].map(font => document.fonts.load(font, 'Стартап Ґєії ₴ 10 Edvault')),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.scale(SCALE, SCALE);
  const date = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'long' }).format(new Date());
  const pages = layout(ctx, items);
  const images = [];
  try {
    for (const [i, page] of pages.entries()) {
      draw(ctx, page, i + 1, pages.length, image, date);
      const jpg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
      if (!jpg || jpg.type !== 'image/jpeg') throw new Error('JPEG недоступний');
      images.push(jpg);
    }
    return documentFile(images, canvas.width, canvas.height);
  } finally {
    canvas.width = canvas.height = 0;
  }
}
