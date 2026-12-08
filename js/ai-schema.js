// Gemeinsam für Artefakt (Claude über das eigene Konto) und Server (Claude API):
// Anweisungen, JSON-Schemas und strenge Prüfung der Antworten. Ohne Abhängigkeiten.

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
  label_size: str,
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

export const ANALYZE_INSTRUCTIONS = `Du bist die Bilderkennung der Mode-App „Verde Vintage“. Du bekommst ein Foto, meist im Laden oder zu Hause aufgenommen, und beschreibst das Kleidungsstück, das im Mittelpunkt steht. Hintergrund, Kleiderbügel, Hände und Spiegel ignorierst du.

Regeln:
- Ist kein Kleidungsstück, Schuh oder Mode-Accessoire erkennbar, setze is_clothing auf false und fülle die übrigen Felder mit deiner besten Schätzung.
- category: top (Shirts, Blusen, Pullover, Hemden), bottom (Hosen, Röcke, Shorts), dress (Kleider, Overalls), outer (Jacken, Mäntel, Blazer), shoes, accessory (Taschen, Hüte, Mützen, Gürtel, Schals).
- type: die nächstliegende Grundform aus der Liste; sie dient nur als Symbol.
- name: kurzer deutscher Name, 2–4 Wörter, z. B. „Rostrote Cordjacke“.
- main_color_hex: die Farbe des Stoffs selbst als #rrggbb, nicht die des Hintergrunds. accent_colors_hex: höchstens zwei klar sichtbare Zweitfarben (Muster, Besatz), sonst leer.
- material und fit: nur was sichtbar oder auf einem Etikett lesbar ist; wenn unklar, schreibe „unklar“.
- styles: 1–3 passende Stile.
- quality_notes: ein kurzer Satz zu sichtbarer Verarbeitung oder Zustand (bei Second-Hand: Pilling, Flecken, Nähte), sonst leer.
- label_size: die Größe, falls ein Etikett oder Preisschild lesbar ist (z. B. „M“, „W32/L34“, „42“), sonst leer.
- confidence: wie sicher du dir insgesamt bist.
Antworte auf Deutsch.`;

export const EVALUATE_INSTRUCTIONS = `Du bist die Stilberatung der Mode-App „Verde Vintage“. Jemand steht im Laden und überlegt, ein Teil zu kaufen. Die App hat bereits einen rechnerischen Score aus Farbharmonie, Kombinierbarkeit und Stilprofil berechnet – den sollst du nicht wiederholen, sondern um das ergänzen, was eine Rechnung nicht sieht: Schnitt, Material, Anlass, Lücken und Doppelungen im Schrank.

Regeln:
- Sprich die Person direkt mit „du“ an, ehrlich und konkret, ohne Verkaufssprache. Wenn das Teil nicht passt, sag es klar.
- headline: ein Satz mit deinem Urteil.
- pros und cons: je 1–3 kurze Punkte. Wenn es keine Gegenargumente gibt, bleibt cons leer.
- outfit_ideas: bis zu 3 Outfits. item_ids dürfen nur IDs aus der mitgeschickten Schrankliste enthalten; das neue Teil zählt automatisch dazu und wird nicht aufgeführt. Ist der Schrank leer oder passt nichts, bleibt die Liste leer.
- wardrobe_gap: ein Satz dazu, was im Schrank fehlt, damit das Teil richtig funktioniert – oder ob es eine echte Lücke schließt. Leer, wenn nichts Relevantes.
- Berücksichtige die Angaben der Person: Passt die Etikettgröße zu ihrer Größe und gewünschten Passform? Liegt der Preis im Budget? Passt das Teil zu Alter und Alltag, ohne Klischees? Erwähne nur, was wirklich relevant ist.
- tip: ein praktischer Tipp (Styling, Größe, Pflege, Second-Hand-Check). Leer, wenn nichts Sinnvolles.
Antworte auf Deutsch.`;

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
    label_size: clip(r.label_size, 20),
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


export function buildEvaluationInput(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  if (!p.item || typeof p.item !== 'object') return null;
  const wardrobe = (Array.isArray(p.wardrobe) ? p.wardrobe : []).filter((i) => i && typeof i.id === 'string').slice(0, 150);
  const profile = p.profile && typeof p.profile === 'object' ? p.profile : null;
  const score = p.score && typeof p.score === 'object' ? p.score : {};

  const text = [
    '## Das Teil im Laden',
    describeItem({ ...p.item, id: 'neu' }),
    p.item.fit ? `Schnitt: ${clip(p.item.fit, 60)}` : '',
    p.item.quality_notes ? `Zustand/Verarbeitung: ${clip(p.item.quality_notes, 200)}` : '',
    p.item.label_size ? `Größe laut Etikett: ${clip(p.item.label_size, 20)}` : '',
    Number.isFinite(p.item.price) && p.item.price > 0 ? `Preis: ${Math.round(p.item.price * 100) / 100} €` : '',
    '',
    '## Angaben der Person',
    clip(p.about, 600) || 'Keine Angaben.',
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

  return { text, wardrobeIds: wardrobe.map((i) => i.id) };
}
