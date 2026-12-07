// Flat-Lay-Illustrationen als SVG (eigene, generische Formen).
import { shade, describeColor } from './color.js';

export const TYPE_CATEGORY = {
  tee: 'top', shirt: 'top', knit: 'top', blouse: 'top',
  pants: 'bottom', jeans: 'bottom', skirt: 'bottom', shorts: 'bottom',
  dress: 'dress', jacket: 'outer', coat: 'outer',
  sneaker: 'shoes', boot: 'shoes', loafer: 'shoes', heel: 'shoes', sandal: 'shoes',
  bag: 'accessory', hat: 'accessory', cap: 'accessory',
};

export const CATEGORY_DEFAULT_TYPE = {
  top: 'tee', bottom: 'pants', dress: 'dress', outer: 'jacket', shoes: 'sneaker', accessory: 'bag',
};

const LONG_SLEEVE = 'M30 6 L42 2 Q50 12 58 2 L70 6 L90 30 L96 80 L84 82 L74 40 L74 98 L26 98 L26 40 L16 82 L4 80 L10 30 Z';

// Pfade im 100×100-Raster. detail = zusätzliche Linien in dunklerem Ton.
const SHAPES = {
  tee: { d: 'M30 8 L42 4 Q50 13 58 4 L70 8 L94 26 L82 40 L72 33 L72 96 L28 96 L28 33 L18 40 L6 26 Z' },
  shirt: { d: LONG_SLEEVE, detail: 'M42 2 L50 14 L58 2 M50 14 L50 98 M47 30 h0.1 M47 50 h0.1 M47 70 h0.1' },
  knit: { d: LONG_SLEEVE, detail: 'M26 90 L74 90 M26 94 L74 94 M5 74 L16 76 M84 76 L95 74' },
  blouse: { d: 'M30 8 L42 4 Q50 14 58 4 L70 8 L94 30 Q86 40 80 38 L72 33 L72 96 L28 96 L28 33 L20 38 Q14 40 6 30 Z', detail: 'M40 10 Q50 24 60 10 M44 16 Q50 22 56 16' },
  pants: { d: 'M24 2 L76 2 L82 98 L58 98 L50 34 L42 98 L18 98 Z', detail: 'M24 9 L76 9' },
  jeans: { d: 'M24 2 L76 2 L82 98 L58 98 L50 34 L42 98 L18 98 Z', detail: 'M24 9 L76 9 M32 9 Q34 20 26 22 M68 9 Q66 20 74 22 M50 9 L50 30' },
  shorts: { d: 'M20 18 L80 18 L88 74 L56 76 L50 46 L44 76 L12 74 Z', detail: 'M20 25 L80 25' },
  skirt: { d: 'M32 6 L68 6 L90 94 L10 94 Z', detail: 'M32 13 L68 13 M42 13 L34 94 M58 13 L66 94' },
  dress: { d: 'M36 2 L44 2 Q50 10 56 2 L64 2 L67 26 L60 38 L86 98 L14 98 L40 38 L33 26 Z', detail: 'M40 38 L60 38' },
  jacket: { d: 'M30 4 L44 2 L50 30 L56 2 L70 4 L92 22 L98 86 L84 88 L78 44 L78 92 L22 92 L22 44 L16 88 L2 86 L8 22 Z', detail: 'M50 30 L50 92 M44 2 L40 26 L50 30 M56 2 L60 26 L50 30' },
  coat: { d: 'M30 2 L44 0 L50 26 L56 0 L70 2 L92 20 L98 80 L84 82 L78 42 L80 100 L20 100 L22 42 L16 82 L2 80 L8 20 Z', detail: 'M50 26 L50 100 M44 0 L38 24 L50 26 M56 0 L62 24 L50 26 M44 50 h0.1 M44 66 h0.1' },
  sneaker: { d: 'M6 56 L12 30 L32 34 L48 46 L82 52 Q96 56 94 70 L6 70 Z', sole: 'M6 66 L94 66 L94 74 L6 74 Z', detail: 'M24 36 L34 48 M32 36 L40 48' },
  boot: { d: 'M22 2 L48 2 L48 50 L84 58 Q96 62 94 76 L22 76 Z', sole: 'M22 74 L94 74 L94 80 L22 80 Z', detail: 'M22 10 L48 10' },
  loafer: { d: 'M6 58 Q10 40 30 44 L70 50 Q94 54 94 68 L6 68 Z', detail: 'M44 48 L62 52' },
  heel: { d: 'M8 62 Q14 40 36 46 L74 54 L88 42 L92 46 L84 70 L78 70 L76 62 L38 62 L28 70 L8 70 Z' },
  sandal: { d: 'M6 64 L94 64 L94 72 L6 72 Z', detail: 'M20 64 Q34 40 48 64 M56 64 Q70 44 84 64' },
  bag: { d: 'M16 38 L84 38 L90 94 L10 94 Z', handle: 'M34 38 Q34 10 50 10 Q66 10 66 38', detail: 'M16 50 L84 50' },
  hat: { d: 'M30 64 Q32 30 50 30 Q68 30 70 64 Z M6 66 Q50 54 94 66 Q50 82 6 66 Z', detail: 'M31 58 Q50 52 69 58' },
  cap: { d: 'M22 64 Q22 30 50 30 Q78 30 78 64 Z M66 58 Q92 58 98 68 L66 68 Z', detail: 'M50 30 L50 64' },
};

function strokeFor(color) {
  return describeColor(color).l > 0.85 ? '#b9c7bd' : shade(color, -0.35);
}

function shapeMarkup(type, color, opts = {}) {
  const s = SHAPES[type] || SHAPES.tee;
  const stroke = strokeFor(color);
  const sw = opts.strokeWidth ?? 1.6;
  let m = '';
  if (s.handle) m += `<path d="${s.handle}" fill="none" stroke="${shade(color, -0.2)}" stroke-width="4" stroke-linecap="round"/>`;
  m += `<path d="${s.d}" fill="${color}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  if (s.sole) m += `<path d="${s.sole}" fill="#fbfbf8" stroke="${stroke}" stroke-width="${sw}"/>`;
  if (s.detail) m += `<path d="${s.detail}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" opacity="0.8"/>`;
  return m;
}

function place(type, color, [x, y, w, h], pair = false) {
  const scale = Math.min(w, h) / 100;
  const tx = x + (w - 100 * scale) / 2, ty = y + (h - 100 * scale) / 2;
  const g = (dx = 0, dy = 0) => `<g transform="translate(${tx + dx} ${ty + dy}) scale(${scale})">${shapeMarkup(type, color)}</g>`;
  return pair ? g(-6 * scale, -6 * scale) + g(4 * scale, 4 * scale) : g();
}

const SLOTS = {
  top: [18, 8, 84, 76], outer: [106, 8, 84, 96], bottom: [24, 86, 72, 108],
  dress: [16, 8, 88, 186], shoes: [110, 148, 76, 44], accessory: [116, 104, 62, 44],
};

/** Outfit als Flat-Lay (200×200). */
export function outfitSVG(pieces) {
  let body = '';
  const order = ['outer', 'top', 'dress', 'bottom', 'accessory', 'shoes'];
  for (const cat of order) {
    for (const p of pieces.filter((pc) => TYPE_CATEGORY[pc.type] === cat)) {
      body += place(p.type, p.color, SLOTS[cat], cat === 'shoes');
    }
  }
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img">${body}</svg>`;
}

/** Einzelnes Teil, z. B. als Bild für Beispiel-Schrank. */
export function itemSVG(type, color, bg = '#eef5f0') {
  const pair = TYPE_CATEGORY[type] === 'shoes';
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="${bg}"/>${place(type, color, [30, 30, 140, 140], pair)}</svg>`;
}

export function svgDataUrl(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
