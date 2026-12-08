// KI-Anbindung mit zwei Wegen:
// 1) In claude.ai (Artefakt): Claude über das Konto der Person, die die Seite nutzt – kein Schlüssel nötig.
// 2) Eigenständig: über den eigenen Server (server/), der den API-Schlüssel hält.
// Ohne beides bleibt die App im manuellen Modus voll nutzbar.
import { describeColor, hexDistance, FAMILIES } from './color.js';
import {
  ANALYZE_SCHEMA, EVALUATE_SCHEMA, ANALYZE_INSTRUCTIONS, EVALUATE_INSTRUCTIONS,
  cleanAnalysis, cleanEvaluation, buildEvaluationInput,
} from './ai-schema.js';

const MODEL = 'claude-sonnet-5-5';
let backend = null;   // 'claude' | 'server' | null
let sample = null;

const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

export class AIError extends Error {
  constructor(message, { fatal = false } = {}) { super(message); this.fatal = fatal; }
}

/** Ermittelt, ob und wie KI verfügbar ist. */
export async function checkAI() {
  if (window.claude?.use) {
    try {
      sample = await withTimeout(window.claude.use('sample'), 12000);
      const limits = sample ? await sample.limits().catch(() => null) : null;
      if (limits?.images) { backend = 'claude'; return true; }
    } catch { /* weiter */ }
    return false; // im Artefakt gibt es keinen eigenen Server
  }
  try {
    const res = await withTimeout(fetch('api/health'), 4000);
    if (res?.ok && (await res.json()).ai) { backend = 'server'; return true; }
  } catch { /* kein Server */ }
  return false;
}

export const aiBackend = () => backend;

// ---------- Weg 1: Claude über das eigene Konto ----------
const SAMPLE_ERRORS = {
  not_granted: ['Du hast der App den Zugriff auf Claude nicht erlaubt.', true],
  sampling_disabled: ['Claude ist für dieses Konto hier nicht verfügbar.', true],
  not_declared: ['Claude ist für diese Seite nicht freigeschaltet.', true],
  capability_disabled: ['Claude ist in dieser Ansicht nicht nutzbar.', true],
  capability_removed: ['Diese Claude-App-Version unterstützt die Funktion nicht.', true],
  images_unavailable: ['In dieser Ansicht können keine Fotos an Claude gehen.', true],
  rate_limited: ['Dein Claude-Nutzungslimit ist gerade erreicht – später nochmal versuchen.'],
  session_expired: ['Bitte bei Claude neu anmelden.'],
  image_rejected: ['Das Foto konnte nicht verarbeitet werden – bitte ein anderes versuchen.'],
  refused: ['Claude hat die Analyse dieses Fotos abgelehnt.'],
  invalid_json: ['Claudes Antwort war unvollständig – bitte nochmal versuchen.'],
  empty_completion: ['Claude hat nichts geantwortet – bitte nochmal versuchen.'],
  cancelled: ['Abgebrochen.'],
};

async function askClaude(instructions, schema, data, opts) {
  const prompt = `${instructions}

Antworte ausschließlich mit einem JSON-Objekt, das genau diesem JSON-Schema entspricht (alle Felder ausfüllen, keine weiteren Felder):
${JSON.stringify(schema)}${data ? `\n\n${data}` : ''}`;
  try {
    return await sample.json(prompt, { model: MODEL, modelTier: 'default', ...opts });
  } catch (e) {
    const [msg, fatal] = SAMPLE_ERRORS[e?.code] || ['Claude ist gerade nicht erreichbar.'];
    throw new AIError(msg, { fatal: !!fatal });
  }
}

// ---------- Weg 2: eigener Server ----------
async function callServer(path, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new AIError(data.error || `Fehler ${res.status}`);
    return data;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err.name === 'AbortError') throw new AIError('Zeitüberschreitung – Claude hat zu lange gebraucht.');
    throw new AIError('Keine Verbindung zum Server.');
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Öffentliche Funktionen ----------
/** @param photo {{blob: Blob, dataUrl: string}} */
export async function analyzeImage(photo) {
  if (backend === 'claude') {
    const raw = await askClaude(ANALYZE_INSTRUCTIONS, ANALYZE_SCHEMA,
      'Das angehängte Foto zeigt das Kleidungsstück. Beschreibe es.', { images: [photo.blob], effort: 'low' });
    return cleanAnalysis(raw);
  }
  if (backend === 'server') return callServer('api/analyze', { image: photo.dataUrl }, 60000);
  throw new AIError('KI ist nicht verfügbar.');
}

export async function evaluateWithAI(item, wardrobe, profile, score, about = '') {
  const slim = (i) => ({
    id: i.id, name: i.name, category: i.category, pattern: !!i.pattern, styles: i.styles,
    material: i.material || '', colorNames: i.colors.map((c) => describeColor(c).name),
  });
  const payload = {
    item: {
      ...slim({ ...item, id: 'neu' }), fit: item.ai?.fit || '', quality_notes: item.ai?.quality_notes || '',
      label_size: item.ai?.label_size || '', price: item.price,
    },
    about,
    wardrobe: wardrobe.slice(0, 150).map(slim),
    profile: profile ? {
      top: profile.top.slice(0, 3),
      palette: Object.entries(profile.palette).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => FAMILIES[k]),
    } : null,
    score: { total: score.total, goodMatches: score.good.length, duplicate: score.duplicates.length > 0 },
  };
  if (backend === 'claude') {
    const built = buildEvaluationInput(payload);
    const raw = await askClaude(EVALUATE_INSTRUCTIONS, EVALUATE_SCHEMA, built.text, { effort: 'medium' });
    return cleanEvaluation(raw, built.wardrobeIds);
  }
  if (backend === 'server') return callServer('api/evaluate', payload, 90000);
  throw new AIError('KI ist nicht verfügbar.');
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
