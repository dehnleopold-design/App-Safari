// Claude-Anbindung: Prompts, JSON-Schemas, Aufrufe und strenge Prüfung der Antworten.
import Anthropic from '@anthropic-ai/sdk';

export const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';

export const CATEGORIES = ['top', 'bottom', 'dress', 'outer', 'shoes', 'accessory'];
export const TYPES = ['tee', 'shirt', 'knit', 'blouse', 'pants', 'jeans', 'skirt', 'shorts', 'dress',
  'jacket', 'coat', 'sneaker', 'boot', 'loafer', 'heel', 'sandal', 'bag', 'hat', 'cap'];
export const STYLES = ['klassisch', 'minimal', 'street', 'boho', 'retro', 'sport', 'romantisch', 'edgy'];
const SEASONS = ['frühling', 'sommer', 'herbst', 'winter'];
const FORMALITY = ['locker', 'smart-casual', 'elegant'];
const CONFIDENCE = ['hoch', 'mittel', 'niedrig'];

const str = { type: 'string' };
const strArr = { type: 'array', items: str };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

export const ANALYZE_SCHEMA = obj({
  is_clothing: { type: 'boolean' },
  category: { type: 'string', enum: CATEGORIES },
  type: { type: 'string', enum: TYPES },
  name: str,
  main_color_hex: str,
  accent_colors_hex: strArr,
  pattern: { type: 'boolean' },
  pattern_description: str,
  material: str,
  fit: str,
  styles: { type: 'array', items: { type: 'string', enum: STYLES } },
  seasons: { type: 'array', items: { type: 'string', enum: SEASONS } },
  formality: { type: 'string', enum: FORMALITY },
  quality_notes: str,
  confidence: { type: 'string', enum: CONFIDENCE },
});

export const EVALUATE_SCHEMA = obj({
  headline: str,
  pros: strArr,
  cons: strArr,
  outfit_ideas: { type: 'array', items: obj({ title: str, item_ids: strArr, occasion: str, why: str }) },
  wardrobe_gap: str,
  tip: str,
});

const ANALYZE_SYSTEM = `Du bist die Bilderkennung der Mode-App „Verde Vintage“. Du bekommst ein Foto, meist im Laden oder zu Hause aufgenommen, und beschreibst das Kleidungsstück, das im Mittelpunkt steht. Hintergrund, Kleiderbügel, Hände und Spiegel ignorierst du.

Regeln:
- Ist kein Kleidungsstück, Schuh oder Mode-Accessoire erkennbar, setze is_clothing auf false und fülle die übrigen Felder mit deiner besten Schätzung.
- category: top (Shirts, Blusen, Pullover, Hemden), bottom (Hosen, Röcke, Shorts), dress (Kleider, Overalls), outer (Jacken, Mäntel, Blazer), shoes, accessory (Taschen, Hüte, Mützen, Gürtel, Schals).
- type: die nächstliegende Grundform aus der Liste; sie dient nur als Symbol.
- name: kurzer deutscher Name, 2–4 Wörter, z. B. „Rostrote Cordjacke“.
- main_color_hex: die Farbe des Stoffs selbst als #rrggbb, nicht die des Hintergrunds. accent_colors_hex: höchstens zwei klar sichtbare Zweitfarben (Muster, Besatz), sonst leer.
- material und fit: nur was sichtbar oder auf einem Etikett lesbar ist; wenn unklar, schreibe „unklar“.
- styles: 1–3 passende Stile.
- quality_notes: ein kurzer Satz zu sichtbarer Verarbeitung oder Zustand (bei Second-Hand: Pilling, Flecken, Nähte), sonst leer.
- confidence: wie sicher du dir insgesamt bist.
Antworte auf Deutsch.`;

const EVALUATE_SYSTEM = `Du bist die Stilberatung der Mode-App „Verde Vintage“. Jemand steht im Laden und überlegt, ein Teil zu kaufen. Die App hat bereits einen rechnerischen Score aus Farbharmonie, Kombinierbarkeit und Stilprofil berechnet – den sollst du nicht wiederholen, sondern um das ergänzen, was eine Rechnung nicht sieht: Schnitt, Material, Anlass, Lücken und Doppelungen im Schrank.

Regeln:
- Sprich die Person direkt mit „du“ an, ehrlich und konkret, ohne Verkaufssprache. Wenn das Teil nicht passt, sag es klar.
- headline: ein Satz mit deinem Urteil.
- pros und cons: je 1–3 kurze Punkte. Wenn es keine Gegenargumente gibt, bleibt cons leer.
- outfit_ideas: bis zu 3 Outfits. item_ids dürfen nur IDs aus der mitgeschickten Schrankliste enthalten; das neue Teil zählt automatisch dazu und wird nicht aufgeführt. Ist der Schrank leer oder passt nichts, bleibt die Liste leer.
- wardrobe_gap: ein Satz dazu, was im Schrank fehlt, damit das Teil richtig funktioniert – oder ob es eine echte Lücke schließt. Leer, wenn nichts Relevantes.
- tip: ein praktischer Tipp (Styling, Größe, Pflege, Second-Hand-Check). Leer, wenn nichts Sinnvolles.
Antworte auf Deutsch.`;

export class ClaudeError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function makeClient() {
  return process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
}

async function ask(client, { system, content, schema, effort }) {
  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort, format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new ClaudeError(500, 'Der Server hat keinen gültigen API-Schlüssel.');
    if (err instanceof Anthropic.RateLimitError) throw new ClaudeError(429, 'Claude ist gerade ausgelastet. Bitte gleich nochmal versuchen.');
    if (err instanceof Anthropic.BadRequestError) throw new ClaudeError(400, 'Die Anfrage wurde abgelehnt (ungültige Daten).');
    if (err instanceof Anthropic.APIConnectionError) throw new ClaudeError(503, 'Claude ist gerade nicht erreichbar.');
    if (err instanceof Anthropic.APIError) throw new ClaudeError(502, `Fehler von Claude (${err.status}).`);
    throw err;
  }
  if (response.stop_reason === 'refusal') throw new ClaudeError(422, 'Claude hat die Analyse dieses Fotos abgelehnt.');
  if (response.stop_reason === 'max_tokens') throw new ClaudeError(502, 'Antwort von Claude war unvollständig.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new ClaudeError(502, 'Antwort von Claude war kein gültiges JSON.');
  }
}

// ---------- Prüfung & Bereinigung ----------
const HEX = /^#[0-9a-f]{6}$/i;
const clip = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
const oneOf = (v, list, dflt) => (list.includes(v) ? v : dflt);
const subset = (arr, list, max) => [...new Set((Array.isArray(arr) ? arr : []).filter((v) => list.includes(v)))].slice(0, max);
const strings = (arr, max, len) => (Array.isArray(arr) ? arr : []).map((s) => clip(s, len)).filter(Boolean).slice(0, max);

export function cleanAnalysis(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    is_clothing: r.is_clothing !== false,
    category: oneOf(r.category, CATEGORIES, 'top'),
    type: oneOf(r.type, TYPES, 'tee'),
    name: clip(r.name, 60),
    main_color_hex: HEX.test(r.main_color_hex) ? r.main_color_hex.toLowerCase() : null,
    accent_colors_hex: (Array.isArray(r.accent_colors_hex) ? r.accent_colors_hex : []).filter((h) => HEX.test(h)).map((h) => h.toLowerCase()).slice(0, 2),
    pattern: !!r.pattern,
    pattern_description: clip(r.pattern_description, 80),
    material: clip(r.material, 60),
    fit: clip(r.fit, 60),
    styles: subset(r.styles, STYLES, 3),
    seasons: subset(r.seasons, SEASONS, 4),
    formality: oneOf(r.formality, FORMALITY, 'locker'),
    quality_notes: clip(r.quality_notes, 200),
    confidence: oneOf(r.confidence, CONFIDENCE, 'niedrig'),
  };
}

export function cleanEvaluation(raw, wardrobeIds) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const ids = new Set(wardrobeIds);
  return {
    headline: clip(r.headline, 200),
    pros: strings(r.pros, 3, 200),
    cons: strings(r.cons, 3, 200),
    outfit_ideas: (Array.isArray(r.outfit_ideas) ? r.outfit_ideas : []).slice(0, 3).map((o) => ({
      title: clip(o?.title, 60),
      item_ids: [...new Set((Array.isArray(o?.item_ids) ? o.item_ids : []).filter((id) => ids.has(id)))].slice(0, 5),
      occasion: clip(o?.occasion, 80),
      why: clip(o?.why, 240),
    })).filter((o) => o.title && o.item_ids.length),
    wardrobe_gap: clip(r.wardrobe_gap, 240),
    tip: clip(r.tip, 240),
  };
}

// ---------- Öffentliche Funktionen ----------
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export async function analyzeImage(client, imageDataUrl) {
  const m = DATA_URL.exec(imageDataUrl || '');
  if (!m) throw new ClaudeError(400, 'Bild fehlt oder hat ein ungültiges Format.');
  const raw = await ask(client, {
    system: ANALYZE_SYSTEM,
    effort: 'low',
    schema: ANALYZE_SCHEMA,
    content: [
      { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } },
      { type: 'text', text: 'Beschreibe das Kleidungsstück auf diesem Foto.' },
    ],
  });
  return cleanAnalysis(raw);
}

const describeItem = (i) => {
  const parts = [`id=${clip(i.id, 40)}`, `Kategorie=${oneOf(i.category, CATEGORIES, '?')}`];
  if (i.name) parts.push(`Name="${clip(i.name, 60)}"`);
  if (Array.isArray(i.colorNames) && i.colorNames.length) parts.push(`Farben=${strings(i.colorNames, 3, 20).join('/')}`);
  parts.push(i.pattern ? 'gemustert' : 'uni');
  if (i.material) parts.push(`Material=${clip(i.material, 40)}`);
  const st = subset(i.styles, STYLES, 3);
  if (st.length) parts.push(`Stil=${st.join('/')}`);
  return '- ' + parts.join(', ');
};

export async function evaluateItem(client, payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  if (!p.item || typeof p.item !== 'object') throw new ClaudeError(400, 'Teil fehlt.');
  const wardrobe = (Array.isArray(p.wardrobe) ? p.wardrobe : []).filter((i) => i && typeof i.id === 'string').slice(0, 150);
  const profile = p.profile && typeof p.profile === 'object' ? p.profile : null;
  const score = p.score && typeof p.score === 'object' ? p.score : {};

  const text = [
    '## Das Teil im Laden',
    describeItem({ ...p.item, id: 'neu' }),
    p.item.fit ? `Schnitt: ${clip(p.item.fit, 60)}` : '',
    p.item.quality_notes ? `Zustand/Verarbeitung: ${clip(p.item.quality_notes, 200)}` : '',
    '',
    '## Stilprofil der Person',
    profile
      ? `Hauptstile: ${subset(profile.top, STYLES, 3).join(', ') || 'unbekannt'}; Lieblingsfarbfamilien: ${strings(profile.palette, 3, 20).join(', ') || 'unbekannt'}`
      : 'Kein Stilprofil vorhanden.',
    '',
    '## Rechnerischer Score der App',
    `Gesamt ${Number.isFinite(score.total) ? Math.round(score.total) : '?'}/100; passende Teile im Schrank: ${Number.isFinite(score.goodMatches) ? score.goodMatches : '?'}; ähnliches Teil vorhanden: ${score.duplicate ? 'ja' : 'nein'}`,
    '',
    `## Kleiderschrank (${wardrobe.length} Teile)`,
    wardrobe.length ? wardrobe.map(describeItem).join('\n') : '(leer)',
  ].filter((l) => l !== null).join('\n');

  const raw = await ask(client, { system: EVALUATE_SYSTEM, effort: 'medium', schema: EVALUATE_SCHEMA, content: text });
  return cleanEvaluation(raw, wardrobe.map((i) => i.id));
}
