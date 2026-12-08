import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorHarmony, describeColor, extractPalette, hexToRgb, hexDistance, rgbToHex, rgbToLab, labToRgb } from '../js/color.js';
import { computeProfile, ROUNDS, ARCHETYPES } from '../js/quiz.js';
import { scoreItem, buildOutfits, itemHarmony } from '../js/scoring.js';
import { demoItems } from '../js/demo.js';
import { outfitSVG } from '../js/garments.js';

test('Farbumrechnung ist umkehrbar', () => {
  for (const hex of ['#16372a', '#c9a227', '#ffffff', '#000000', '#4a6f9a']) {
    const back = rgbToHex(labToRgb(rgbToLab(hexToRgb(hex))));
    assert.ok(hexDistance(hex, back) < 1, `${hex} → ${back}`);
  }
});

test('Farbnamen und Familien', () => {
  assert.equal(describeColor('#1c2a4a').name, 'Navy');
  assert.equal(describeColor('#f5f5f5').neutral, true);
  assert.equal(describeColor('#111111').family, 'dunkel');
  assert.equal(describeColor('#e8c4d0').family, 'pastell');
  assert.equal(describeColor('#c46a3a').family, 'erdig');
  assert.equal(describeColor('#2a55b0').family, 'kraeftig');
});

test('Harmonie: Neutral passt, Komplementär erkannt, Pink+Orange beißt sich', () => {
  assert.ok(colorHarmony('#ffffff', '#c0282d').score > 0.8);
  assert.ok(colorHarmony('#2a55b0', '#e07a2e').relation === 'Komplementär');
  const clash = colorHarmony('#d63f8c', '#e07a2e'); // Pink + Orange, ~60° auseinander
  assert.ok(clash.score < 0.55, JSON.stringify(clash));
});

test('Palette: dominante Mittenfarbe wird erkannt, Rand zählt weniger', () => {
  const w = 40, h = 40, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const center = x > 8 && x < 32 && y > 8 && y < 32;
    const [r, g, b] = center ? [201, 162, 39] : [230, 230, 230];
    data.set([r, g, b, 255], i);
  }
  const pal = extractPalette(data, w, h, 4);
  assert.ok(hexDistance(pal[0].hex, '#c9a227') < 5, JSON.stringify(pal));
});

test('Quiz: jede Runde hat 4 Optionen mit gültigen Archetypen', () => {
  assert.equal(ROUNDS.length, 10);
  for (const r of ROUNDS) {
    assert.equal(r.options.length, 4);
    for (const o of r.options) for (const k of Object.keys(o.weights)) assert.ok(ARCHETYPES[k], k);
    for (const o of r.options) assert.match(outfitSVG(o.pieces), /^<svg/);
  }
});

test('Quiz: Profil spiegelt Antworten', () => {
  const answers = ROUNDS.map((r) => r.options.find((o) => (o.weights.boho || 0) >= 2) || null);
  const p = computeProfile(answers);
  assert.equal(p.top[0], 'boho');
  assert.equal(p.weights.boho, 1);
  assert.ok(p.palette.erdig > 0);
});

const profileBoho = computeProfile(ROUNDS.map((r) => r.options.find((o) => (o.weights.boho || 0) >= 2) || null));

test('Scoring: leerer Schrank ist vorläufig', () => {
  const s = scoreItem({ category: 'top', colors: ['#efe6d2'], pattern: false, styles: ['boho'] }, [], profileBoho);
  assert.equal(s.lowConfidence, true);
  assert.equal(s.parts.color, null);
  assert.ok(s.total >= 0 && s.total <= 100);
});

test('Scoring: passendes Teil schlägt unpassendes', () => {
  const wardrobe = demoItems();
  const good = scoreItem({ category: 'top', colors: ['#efe6d2'], pattern: false, styles: ['boho'] }, wardrobe, profileBoho);
  const bad = scoreItem({ category: 'top', colors: ['#d63f8c', '#e07a2e'], pattern: true, styles: ['sport'] }, wardrobe, profileBoho);
  assert.ok(good.total > bad.total, `${good.total} vs ${bad.total}`);
  assert.ok(good.outfits.length > 0);
  assert.ok(good.verdict.key === 'buy' || good.verdict.key === 'maybe');
});

test('Scoring: Dublette wird erkannt', () => {
  const wardrobe = demoItems();
  const s = scoreItem({ category: 'bottom', colors: ['#4b709b'], pattern: false, styles: [] }, wardrobe, profileBoho);
  assert.equal(s.duplicates.length, 1);
  assert.ok(s.reasons.some((r) => r.text.includes('Blue Jeans')));
});

test('Outfits enthalten Pflicht-Slots', () => {
  const wardrobe = demoItems();
  const outfits = buildOutfits({ id: 'x', category: 'dress', colors: ['#efe6d2'], pattern: false, styles: [] }, wardrobe);
  assert.ok(outfits.length > 0);
  for (const o of outfits) assert.ok(o.pieces.some((p) => p.category === 'shoes'));
});

test('Muster + Muster wird abgewertet', () => {
  const a = { colors: ['#efe6d2'], pattern: true }, b = { colors: ['#1c2a4a'], pattern: true };
  assert.ok(itemHarmony(a, b).score < itemHarmony({ ...a, pattern: false }, b).score);
});

import { cleanAbout, aboutSummary, budgetNote } from '../js/about.js';
import { cleanAnalysis, buildEvaluationInput } from '../js/ai-schema.js';

test('Bogen: nur gültige Werte werden übernommen', () => {
  const a = cleanAbout({ age: '25–34', sizeTop: 'M', height: '182', shoe: '99', fit: 'quatsch', sizeBottom: '  W32/L32 ', x: 1 });
  assert.deepEqual(a, { age: '25–34', height: 182, sizeTop: 'M', sizeBottom: 'W32/L32' });
  assert.equal(aboutSummary(a), 'Alter: 25–34; Körpergröße: 182 cm; Größe Oberteile: M; Hosengröße: W32/L32');
});

test('Budget-Hinweis', () => {
  assert.equal(budgetNote(60, { budget: '20–50 €' }).tone, 'bad');
  assert.equal(budgetNote(30, { budget: '20–50 €' }).tone, 'good');
  assert.equal(budgetNote(undefined, { budget: '20–50 €' }), null);
  assert.equal(budgetNote(500, { budget: 'über 100 €' }), null);
});

test('Stilberatung bekommt Angaben, Preis und Etikettgröße', () => {
  const { text } = buildEvaluationInput({
    item: { category: 'top', label_size: 'L', price: 24.9 }, about: 'Größe Oberteile: M; Wie soll es sitzen?: oversized', wardrobe: [],
  });
  assert.match(text, /Größe laut Etikett: L/);
  assert.match(text, /Preis: 24.9 €/);
  assert.match(text, /oversized/);
  assert.equal(cleanAnalysis({ label_size: 'M'.repeat(50) }).label_size.length, 20);
});
