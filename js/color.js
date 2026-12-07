// Reine Farblogik – ohne DOM, in Node testbar.

export function hexToRgb(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b]
    .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
    .join('');
}

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

function lin(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function rgbToLab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function hexDistance(h1, h2) {
  return deltaE(rgbToLab(hexToRgb(h1)), rgbToLab(hexToRgb(h2)));
}

// Benannte Modefarben. "neutral" = klassische Kombinierfarben.
export const NAMED_COLORS = [
  ['Schwarz', '#141414', true], ['Anthrazit', '#3a3a3c', true], ['Grau', '#8a8a8a', true],
  ['Hellgrau', '#c8c8c8', true], ['Weiß', '#f7f7f5', true], ['Creme', '#efe6d2', true],
  ['Greige', '#cfc6b8', true], ['Beige', '#d6c3a0', true], ['Taupe', '#8b7d6b', true],
  ['Camel', '#b98a55', true], ['Braun', '#6b4a2f', true], ['Navy', '#1c2a4a', true],
  ['Jeansblau', '#4a6f9a', true],
  ['Bordeaux', '#6d1a2a', false], ['Rot', '#c0282d', false], ['Rosa', '#e8a3b5', false],
  ['Puder', '#e6c3cb', false], ['Pink', '#d63f8c', false], ['Rost', '#a6502b', false], ['Terrakotta', '#c46a3a', false],
  ['Orange', '#e07a2e', false], ['Senf', '#c9a227', false], ['Gelb', '#ecd04a', false],
  ['Oliv', '#6b6b2e', false], ['Khaki', '#8f8a5a', false], ['Grün', '#2f7d4a', false],
  ['Salbei', '#a9c5b1', false], ['Mint', '#a8dcc4', false], ['Petrol', '#1f5f66', false],
  ['Türkis', '#2fa6a6', false], ['Hellblau', '#9cc3e6', false], ['Blau', '#2a55b0', false],
  ['Lila', '#6c4a9a', false], ['Flieder', '#b9a3d6', false],
].map(([name, hex, neutral]) => ({ name, hex, neutral, lab: rgbToLab(hexToRgb(hex)) }));

export function nameColor(hex) {
  const lab = rgbToLab(hexToRgb(hex));
  let best = NAMED_COLORS[0], bestD = Infinity;
  for (const c of NAMED_COLORS) {
    const d = deltaE(lab, c.lab);
    if (d < bestD) { bestD = d; best = c; }
  }
  return { ...best, distance: bestD };
}

export const FAMILIES = {
  neutral: 'Neutral', erdig: 'Erdig', pastell: 'Pastell', kraeftig: 'Kräftig', dunkel: 'Dunkel',
};

export function describeColor(hex) {
  const rgb = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(rgb);
  const named = nameColor(hex);
  // Neutral nur, wenn die Farbe wirklich nah am benannten Neutralton liegt
  const neutral = s < 0.15 || (named.neutral && named.distance < 14);
  const desc = { hex, h, s, l, lab: rgbToLab(rgb), name: named.name, neutral };
  desc.family = colorFamily(desc);
  return desc;
}

export function colorFamily({ h, s, l, neutral }) {
  if (l < 0.3) return 'dunkel';
  if (neutral) return 'neutral';
  if (l > 0.72) return 'pastell';
  if (((h >= 12 && h <= 75) || (h > 75 && h <= 110 && s < 0.5)) && s < 0.72) return 'erdig';
  if (s >= 0.45) return 'kraeftig';
  return 'neutral';
}

function hueDiff(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// Harmonie zweier Farben: score 0..1 + Beziehung in Klartext.
export function colorHarmony(hexA, hexB) {
  const a = typeof hexA === 'string' ? describeColor(hexA) : hexA;
  const b = typeof hexB === 'string' ? describeColor(hexB) : hexB;
  const contrast = Math.abs(a.l - b.l);

  if (a.neutral && b.neutral) {
    return { score: contrast < 0.08 && hueDiff(a.h, b.h) > 20 ? 0.74 : 0.86, relation: 'Neutral-Basis' };
  }
  if (a.neutral || b.neutral) return { score: 0.88, relation: 'Neutral-Basis' };

  const d = hueDiff(a.h, b.h);
  let score, relation;
  if (d <= 12) { score = contrast > 0.15 ? 0.88 : 0.8; relation = 'Ton-in-Ton'; }
  else if (d <= 40) { score = 0.8; relation = 'Analog'; }
  else if (d >= 150) { score = 0.74; relation = 'Komplementär'; }
  else if (d >= 105) { score = 0.63; relation = 'Spannungsvoll'; }
  else { score = 0.4; relation = 'Beißt sich'; }

  if (a.s > 0.6 && b.s > 0.6 && score < 0.7) score -= 0.15;
  if (a.l > 0.7 && b.l > 0.7) score = Math.min(0.92, score + 0.1); // Pastelle vertragen sich
  if (score < 0.55 && relation !== 'Beißt sich') relation = 'Beißt sich';
  return { score: Math.max(0, Math.min(1, score)), relation };
}

export function shade(hex, amount) {
  const [r, g, b] = hexToRgb(hex);
  const t = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  return rgbToHex([r + (t - r) * p, g + (t - g) * p, b + (t - b) * p]);
}

// Deterministischer Zufall für reproduzierbares K-Means.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Hauptfarben aus RGBA-Pixeln. Pixel nahe der Bildmitte zählen stärker,
 * weil das Kleidungsstück meist mittig fotografiert wird.
 * @returns {{hex:string, weight:number}[]} absteigend nach Gewicht
 */
export function extractPalette(data, width, height, k = 5) {
  const pts = [], wts = [];
  const cx = width / 2, cy = height / 2, sigma = 0.32 * Math.min(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      pts.push(rgbToLab([data[i], data[i + 1], data[i + 2]]));
      const r2 = (x - cx) ** 2 + (y - cy) ** 2;
      wts.push(Math.exp(-r2 / (2 * sigma * sigma)));
    }
  }
  if (!pts.length) return [];
  k = Math.min(k, pts.length);

  // k-means++ Initialisierung
  const rnd = mulberry32(42);
  const centers = [pts[Math.floor(rnd() * pts.length)].slice()];
  while (centers.length < k) {
    const d2 = pts.map((p) => Math.min(...centers.map((c) => deltaE(p, c) ** 2)));
    const sum = d2.reduce((a, b) => a + b, 0);
    if (sum === 0) break;
    let r = rnd() * sum, idx = 0;
    while (r > d2[idx] && idx < d2.length - 1) { r -= d2[idx]; idx++; }
    centers.push(pts[idx].slice());
  }

  const assign = new Array(pts.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < pts.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = deltaE(pts[i], centers[c]);
        if (d < bd) { bd = d; best = c; }
      }
      assign[i] = best;
    }
    const acc = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pts.length; i++) {
      const a = acc[assign[i]], w = wts[i];
      a[0] += pts[i][0] * w; a[1] += pts[i][1] * w; a[2] += pts[i][2] * w; a[3] += w;
    }
    acc.forEach((a, c) => { if (a[3] > 0) centers[c] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }

  let clusters = centers.map((c) => ({ lab: c, weight: 0 }));
  for (let i = 0; i < pts.length; i++) clusters[assign[i]].weight += wts[i];

  // Sehr ähnliche Cluster zusammenführen
  clusters.sort((a, b) => b.weight - a.weight);
  const merged = [];
  for (const c of clusters) {
    const m = merged.find((x) => deltaE(x.lab, c.lab) < 10);
    if (m) m.weight += c.weight; else merged.push({ ...c });
  }
  const total = merged.reduce((s, c) => s + c.weight, 0) || 1;
  return merged
    .map((c) => ({ hex: rgbToHex(labToRgb(c.lab)), weight: c.weight / total }))
    .filter((c) => c.weight >= 0.05)
    .sort((a, b) => b.weight - a.weight);
}

export function labToRgb([L, A, B]) {
  const fy = (L + 16) / 116, fx = A / 500 + fy, fz = fy - B / 200;
  const inv = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const x = inv(fx) * 0.95047, y = inv(fy), z = inv(fz) * 1.08883;
  const r = x * 3.2406 + y * -1.5372 + z * -0.4986;
  const g = x * -0.9689 + y * 1.8758 + z * 0.0415;
  const b = x * 0.0557 + y * -0.204 + z * 1.057;
  const gam = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  return [gam(r), gam(g), gam(b)];
}
