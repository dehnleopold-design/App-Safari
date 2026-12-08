// Foto laden → komprimiertes Bild zum Speichern + Farbpalette.
import { extractPalette } from './color.js';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild konnte nicht geladen werden')); };
    img.src = url;
  });
}

function drawScaled(img, max) {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (canvas, q) => new Promise((resolve, reject) =>
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht umgewandelt werden'))), 'image/jpeg', q));

/**
 * @returns image: kleines JPEG zum Speichern (~30–60 KB), palette: Hauptfarben,
 *          aiPhoto: größere Version nur für die Analyse (wird nicht gespeichert)
 */
export async function processPhoto(file) {
  const img = await loadImage(file);
  const image = drawScaled(img, 480).toDataURL('image/jpeg', 0.78);
  const big = drawScaled(img, 1024);
  const aiPhoto = { blob: await toBlob(big, 0.85), dataUrl: big.toDataURL('image/jpeg', 0.85) };

  // Analyse: mittlere 70 % auf 56 px herunterskaliert
  const a = document.createElement('canvas');
  const n = 56;
  a.width = n; a.height = n;
  const ctx = a.getContext('2d', { willReadFrequently: true });
  const sw = img.width * 0.7, sh = img.height * 0.7;
  ctx.drawImage(img, img.width * 0.15, img.height * 0.15, sw, sh, 0, 0, n, n);
  const palette = extractPalette(ctx.getImageData(0, 0, n, n).data, n, n, 5);
  return { image, palette, aiPhoto };
}
