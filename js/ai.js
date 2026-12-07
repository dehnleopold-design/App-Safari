// Client für die Server-Endpunkte. Ohne Server/Schlüssel bleibt die App voll nutzbar (manueller Modus).
import { describeColor, hexDistance, FAMILIES } from './color.js';

async function call(path, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`);
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Zeitüberschreitung – Claude hat zu lange gebraucht.');
    if (err instanceof TypeError) throw new Error('Keine Verbindung zum Server.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkAI() {
  try {
    const h = await call('api/health', null, 4000);
    return !!h.ai;
  } catch {
    return false;
  }
}

export const analyzeImage = (image) => call('api/analyze', { image }, 60000);

export function evaluateWithAI(item, wardrobe, profile, score) {
  const slim = (i) => ({
    id: i.id, name: i.name, category: i.category, pattern: !!i.pattern, styles: i.styles,
    material: i.material || '', colorNames: i.colors.map((c) => describeColor(c).name),
  });
  return call('api/evaluate', {
    item: { ...slim({ ...item, id: 'neu' }), fit: item.ai?.fit || '', quality_notes: item.ai?.quality_notes || '' },
    wardrobe: wardrobe.slice(0, 150).map(slim),
    profile: profile ? {
      top: profile.top.slice(0, 3),
      palette: Object.entries(profile.palette).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => FAMILIES[k]),
    } : null,
    score: { total: score.total, goodMatches: score.good.length, duplicate: score.duplicates.length > 0 },
  }, 90000);
}

/**
 * Claudes Farbangabe ist geschätzt, die lokale Palette ist pixelgenau, aber evtl. vom Hintergrund verfälscht.
 * Liegt eine lokale Farbe nah an Claudes Hauptfarbe, nehmen wir die lokale; sonst Claudes.
 */
export function mergePalette(palette, analysis) {
  const main = analysis.main_color_hex;
  if (!main) return { palette, main: 0 };
  let best = -1, bestD = Infinity;
  palette.forEach((c, i) => { const d = hexDistance(c.hex, main); if (d < bestD) { bestD = d; best = i; } });
  if (best >= 0 && bestD < 22) return { palette, main: best };
  return { palette: [{ hex: main, weight: 0 }, ...palette], main: 0 };
}
