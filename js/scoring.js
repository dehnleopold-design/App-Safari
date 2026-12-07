// Bewertungslogik (ohne DOM).
import { colorHarmony, describeColor, hexDistance, FAMILIES } from './color.js';
import { ARCHETYPES } from './quiz.js';

export const CATEGORIES = {
  top: 'Oberteil',
  bottom: 'Hose/Rock',
  dress: 'Kleid',
  outer: 'Jacke/Mantel',
  shoes: 'Schuhe',
  accessory: 'Accessoire',
};

export const COMPAT = {
  top: ['bottom', 'shoes', 'outer', 'accessory'],
  bottom: ['top', 'shoes', 'outer', 'accessory'],
  dress: ['shoes', 'outer', 'accessory'],
  outer: ['top', 'bottom', 'dress', 'shoes', 'accessory'],
  shoes: ['top', 'bottom', 'dress', 'outer', 'accessory'],
  accessory: ['top', 'bottom', 'dress', 'outer', 'shoes'],
};

// Pflicht-Slots für ein vollständiges Outfit, je nach Kategorie des neuen Teils.
const OUTFIT_TEMPLATES = {
  top: [['bottom', 'shoes']],
  bottom: [['top', 'shoes']],
  dress: [['shoes']],
  outer: [['top', 'bottom', 'shoes'], ['dress', 'shoes']],
  shoes: [['top', 'bottom'], ['dress']],
  accessory: [['top', 'bottom', 'shoes'], ['dress', 'shoes']],
};

export const GOOD_MATCH = 0.72;

/** Harmonie zweier Teile: Hauptfarben zählen 70 %, Akzentfarben 30 %, Muster+Muster wird abgewertet. */
export function itemHarmony(a, b) {
  const [pa, ...accA] = a.colors, [pb, ...accB] = b.colors;
  const main = colorHarmony(pa, pb);
  let score = main.score;
  const accents = [];
  if (accB.length) accents.push(colorHarmony(pa, accB[0]).score);
  if (accA.length) accents.push(colorHarmony(accA[0], pb).score);
  if (accents.length) score = 0.7 * score + 0.3 * (accents.reduce((s, v) => s + v, 0) / accents.length);
  let relation = main.relation;
  if (a.pattern && b.pattern) { score -= 0.18; relation = 'Muster trifft Muster'; }
  return { score: Math.max(0, Math.min(1, score)), relation };
}

const mean = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);

export function styleMatch(item, profile) {
  if (!profile || !item.styles?.length) return { score: 0.55, known: false };
  const best = Math.max(...item.styles.map((s) => profile.weights[s] ?? 0));
  return { score: 0.2 + 0.8 * best, known: true };
}

export function paletteMatch(item, profile) {
  const fam = describeColor(item.colors[0]).family;
  if (!profile) return { score: 0.6, family: fam };
  let score = 0.3 + 0.7 * (profile.palette[fam] ?? 0);
  if (fam === 'neutral') score = Math.max(score, 0.75); // Neutrale Töne funktionieren fast immer
  return { score, family: fam };
}

export function buildOutfits(candidate, wardrobe, max = 3) {
  const pool = wardrobe.filter((i) => i.id !== candidate.id);
  const results = [];
  for (const slots of OUTFIT_TEMPLATES[candidate.category] || []) {
    const options = slots.map((cat) =>
      pool.filter((i) => i.category === cat)
        .map((i) => ({ item: i, h: itemHarmony(candidate, i).score }))
        .sort((a, b) => b.h - a.h)
        .slice(0, 4));
    if (options.some((o) => !o.length)) continue;

    const combos = options.reduce((acc, opts) => acc.flatMap((c) => opts.map((o) => [...c, o.item])), [[]]);
    for (const pieces of combos) {
      const all = [candidate, ...pieces];
      const pairs = [];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) pairs.push(itemHarmony(all[i], all[j]).score);
      results.push({ pieces, score: mean(pairs) });
    }
  }
  results.sort((a, b) => b.score - a.score);

  // Gierige Auswahl mit Abzug für wiederverwendete Teile → abwechslungsreichere Vorschläge
  const chosen = [], used = new Map();
  while (chosen.length < max && results.length) {
    let bestIdx = 0, bestVal = -Infinity;
    results.forEach((r, idx) => {
      const val = r.score - 0.05 * r.pieces.reduce((s, p) => s + (used.get(p.id) || 0), 0);
      if (val > bestVal) { bestVal = val; bestIdx = idx; }
    });
    const [pick] = results.splice(bestIdx, 1);
    if (pick.score < 0.6) break;
    pick.pieces.forEach((p) => used.set(p.id, (used.get(p.id) || 0) + 1));

    // Optional: passende Jacke / Accessoire ergänzen
    const extras = [];
    for (const cat of ['outer', 'accessory']) {
      if (cat === candidate.category || pick.pieces.some((p) => p.category === cat)) continue;
      const best = pool.filter((i) => i.category === cat)
        .map((i) => ({ i, h: mean([candidate, ...pick.pieces].map((x) => itemHarmony(x, i).score)) }))
        .sort((a, b) => b.h - a.h)[0];
      if (best && best.h >= 0.78) extras.push(best.i);
    }
    chosen.push({ pieces: [...pick.pieces, ...extras], score: pick.score });
  }
  return chosen;
}

export function verdictFor(total) {
  if (total >= 75) return { key: 'buy', label: 'Kaufen', sub: 'Passt richtig gut zu dir.' };
  if (total >= 55) return { key: 'maybe', label: 'Überleg’s dir', sub: 'Solide, aber kein Muss.' };
  return { key: 'skip', label: 'Lieber hängen lassen', sub: 'Passt (noch) nicht zu deinem Schrank.' };
}

/**
 * Gesamtbewertung eines Teils gegen Schrank + Profil.
 * candidate: { id?, category, colors:[hex...], pattern, styles:[archetyp] }
 */
export function scoreItem(candidate, wardrobe, profile) {
  const others = wardrobe.filter((i) => i.id !== candidate.id);
  const compatible = others.filter((i) => COMPAT[candidate.category].includes(i.category));
  const matches = compatible
    .map((item) => ({ item, ...itemHarmony(candidate, item) }))
    .sort((a, b) => b.score - a.score);
  const good = matches.filter((m) => m.score >= GOOD_MATCH);
  const outfits = buildOutfits(candidate, others);

  const style = styleMatch(candidate, profile);
  const pal = paletteMatch(candidate, profile);
  const duplicates = others.filter((i) =>
    i.category === candidate.category && !!i.pattern === !!candidate.pattern &&
    hexDistance(i.colors[0], candidate.colors[0]) < 14);

  const parts = { style: style.score, palette: pal.score, color: null, combo: null };
  let raw;
  const lowConfidence = compatible.length === 0;
  if (lowConfidence) {
    raw = 0.6 * style.score + 0.4 * pal.score;
  } else {
    parts.color = mean(matches.slice(0, 3).map((m) => m.score));
    parts.combo = 0.8 * (1 - Math.exp(-good.length / 3)) + 0.2 * (outfits.length ? 1 : 0);
    raw = 0.3 * parts.color + 0.3 * parts.combo + 0.25 * style.score + 0.15 * pal.score;
  }
  const total = Math.max(0, Math.min(100, Math.round(raw * 100) - (duplicates.length ? 15 : 0)));

  // Begründungen in Klartext
  const reasons = [];
  const colorName = describeColor(candidate.colors[0]).name;
  if (lowConfidence) {
    reasons.push({ tone: 'info', text: 'Noch keine passenden Kategorien im Schrank – Bewertung basiert nur auf deinem Stilprofil.' });
  } else {
    reasons.push({
      tone: good.length >= 3 ? 'good' : good.length ? 'info' : 'bad',
      text: good.length
        ? `${colorName} harmoniert mit ${good.length} von ${compatible.length} kombinierbaren Teilen.`
        : `${colorName} harmoniert mit keinem deiner kombinierbaren Teile richtig gut.`,
    });
    reasons.push(outfits.length
      ? { tone: 'good', text: `${outfits.length} komplette${outfits.length === 1 ? 's Outfit' : ' Outfits'} direkt aus deinem Schrank möglich.` }
      : { tone: 'bad', text: 'Kein komplettes Outfit mit deinem aktuellen Schrank möglich.' });
  }
  if (profile && style.known) {
    const tag = candidate.styles.reduce((b, s) => ((profile.weights[s] ?? 0) > (profile.weights[b] ?? 0) ? s : b));
    const rank = profile.top.indexOf(tag);
    reasons.push(rank === 0
      ? { tone: 'good', text: `${ARCHETYPES[tag].label} ist genau dein Hauptstil.` }
      : rank > 0 && rank <= 2
        ? { tone: 'info', text: `${ARCHETYPES[tag].label} liegt auf Platz ${rank + 1} deines Stilprofils.` }
        : { tone: 'bad', text: `${ARCHETYPES[tag].label} gehört nicht zu deinen Lieblingsstilen.` });
  }
  if (profile) {
    reasons.push(pal.score >= 0.7
      ? { tone: 'good', text: `Farbfamilie „${FAMILIES[pal.family]}“ passt zu deiner Palette.` }
      : { tone: 'info', text: `Farbfamilie „${FAMILIES[pal.family]}“ trägst du eher selten.` });
  }
  if (duplicates.length) {
    reasons.push({ tone: 'bad', text: `Sehr ähnliches Teil schon im Schrank: ${duplicates[0].name || describeColor(duplicates[0].colors[0]).name + ' ' + CATEGORIES[duplicates[0].category]}.` });
  }

  return { total, verdict: verdictFor(total), parts, matches, good, outfits, duplicates, reasons, lowConfidence };
}
