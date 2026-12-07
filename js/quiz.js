// Stil-Quiz: Daten + Auswertung (ohne DOM).
import { describeColor, FAMILIES } from './color.js';

export const ARCHETYPES = {
  klassisch: {
    label: 'Klassisch',
    desc: 'Zeitlos, aufgeräumt, hochwertig. Du setzt auf Schnitte, die in zehn Jahren noch funktionieren.',
    keys: ['Trenchcoat', 'Weißes Hemd', 'Bundfaltenhose', 'Loafer'],
  },
  minimal: {
    label: 'Minimalistisch',
    desc: 'Klare Linien, wenige Farben, viel Wirkung. Weniger Teile, die alle miteinander können.',
    keys: ['Feinstrick in Greige', 'Gerade Hose', 'Weiße Sneaker', 'Schwarzer Mantel'],
  },
  street: {
    label: 'Streetwear',
    desc: 'Lässig, urban, selbstbewusst. Komfort trifft Statement – Sneaker sind Pflicht.',
    keys: ['Hoodie', 'Cargohose', 'Statement-Sneaker', 'Cap'],
  },
  boho: {
    label: 'Boho',
    desc: 'Natürlich, verspielt, erdig. Fließende Stoffe, warme Töne und ein Hauch Festival.',
    keys: ['Maxikleid', 'Wildleder-Boots', 'Hut', 'Häkeltasche'],
  },
  retro: {
    label: 'Retro & Vintage',
    desc: 'Du liebst Teile mit Geschichte: 70er-Farben, Schlaghose, Second-Hand-Funde mit Charakter.',
    keys: ['Wildlederjacke', 'Schlagjeans', 'Senfgelber Strick', 'Hemd mit Print'],
  },
  sport: {
    label: 'Sportlich',
    desc: 'Funktional und frisch. Du willst dich bewegen können – und trotzdem gut aussehen.',
    keys: ['Trackjacket', 'Joggpants', 'Running-Sneaker', 'Funktions-Cap'],
  },
  romantisch: {
    label: 'Romantisch',
    desc: 'Weich, feminin, pudrig. Rüschen, Pastell und fließende Röcke sind deins.',
    keys: ['Bluse mit Volants', 'Plisseerock', 'Ballerinas', 'Kleid in Rosé'],
  },
  edgy: {
    label: 'Edgy',
    desc: 'Dunkel, kantig, mit Haltung. Leder, Boots und Schwarz als Grundfarbe.',
    keys: ['Lederjacke', 'Schwarze Jeans', 'Chelsea Boots', 'Band-Shirt'],
  },
};

// Kurzschreibweise: [typ, farbe]
const o = (title, pieces, weights) => ({ title, pieces: pieces.map(([type, color]) => ({ type, color })), weights });

export const ROUNDS = [
  { scene: 'Samstag, Innenstadt', options: [
    o('Hemd & Chino', [['shirt', '#f4f1ea'], ['pants', '#c9b38e'], ['loafer', '#5a3a22'], ['bag', '#7a5230']], { klassisch: 3, minimal: 1 }),
    o('Shirt & Cargo', [['tee', '#2b2b2b'], ['pants', '#6b6b4a'], ['sneaker', '#f2f2f2'], ['cap', '#2b2b2b']], { street: 3, sport: 1 }),
    o('Bluse & Rock', [['blouse', '#ead9b8'], ['skirt', '#b5653a'], ['sandal', '#8a5a35'], ['hat', '#d9c08a']], { boho: 3, romantisch: 1 }),
    o('Strick & Jeans', [['knit', '#c9a227'], ['jeans', '#4a6f9a'], ['loafer', '#6b4a2f']], { retro: 3, boho: 1 }),
  ] },
  { scene: 'Erster Tag im neuen Job', options: [
    o('Schwarz-Weiß', [['shirt', '#ffffff'], ['pants', '#1a1a1a'], ['loafer', '#1a1a1a']], { minimal: 3, klassisch: 1 }),
    o('Camel & Navy', [['shirt', '#a9c4e2'], ['pants', '#1c2a4a'], ['coat', '#b98a55'], ['loafer', '#6b4a2f']], { klassisch: 3 }),
    o('Pudertöne', [['blouse', '#f2c7d1'], ['skirt', '#efe6d2'], ['heel', '#d9b8a8']], { romantisch: 3, klassisch: 1 }),
    o('Ganz in Schwarz', [['tee', '#161616'], ['jacket', '#1a1a1a'], ['jeans', '#3a3a3a'], ['boot', '#111111']], { edgy: 3, minimal: 1 }),
  ] },
  { scene: 'Festival-Wochenende', options: [
    o('Terrakotta-Kleid', [['dress', '#c46a3a'], ['boot', '#6b4a2f'], ['hat', '#d6c3a0']], { boho: 3, retro: 1 }),
    o('Sporty Blau', [['tee', '#ffffff'], ['shorts', '#2a55b0'], ['sneaker', '#f2f2f2'], ['cap', '#2a55b0']], { sport: 3, street: 1 }),
    o('Black Denim', [['tee', '#1a1a1a'], ['shorts', '#2e2e2e'], ['boot', '#111111'], ['jacket', '#6d1a2a']], { edgy: 3, street: 1 }),
    o('70s Orange', [['shirt', '#e07a2e'], ['jeans', '#4a6f9a'], ['sandal', '#8a5a35']], { retro: 3, boho: 1 }),
  ] },
  { scene: 'Sonntagsbrunch', options: [
    o('Rosé-Kleid', [['dress', '#e8a3b5'], ['sandal', '#efe6d2'], ['bag', '#f5f1e6']], { romantisch: 3 }),
    o('Greige-Look', [['knit', '#d6cfc4'], ['pants', '#efe9df'], ['sneaker', '#ffffff']], { minimal: 3, klassisch: 1 }),
    o('Grau & Denim', [['knit', '#8a8a8a'], ['jeans', '#4a6f9a'], ['sneaker', '#f2f2f2'], ['cap', '#161616']], { street: 2, sport: 2 }),
    o('Navy-Strick', [['knit', '#1c2a4a'], ['pants', '#efe6d2'], ['loafer', '#6b4a2f']], { klassisch: 3, retro: 1 }),
  ] },
  { scene: 'Abendessen mit Freunden', options: [
    o('Lederjacke', [['jacket', '#141414'], ['tee', '#ffffff'], ['jeans', '#2b2b2b'], ['boot', '#111111']], { edgy: 3 }),
    o('Bordeaux-Kleid', [['dress', '#6d1a2a'], ['heel', '#161616']], { retro: 3, romantisch: 1 }),
    o('Monochrom', [['knit', '#141414'], ['pants', '#141414'], ['loafer', '#141414']], { minimal: 3, edgy: 1 }),
    o('Oliv & Creme', [['blouse', '#efe6d2'], ['skirt', '#6b6b2e'], ['boot', '#b98a55'], ['bag', '#8a5a35']], { boho: 3 }),
  ] },
  { scene: 'Kalter Wintertag', options: [
    o('Camel-Mantel', [['coat', '#b98a55'], ['knit', '#efe6d2'], ['pants', '#3a3a3a'], ['boot', '#3a2a1a']], { klassisch: 3, minimal: 1 }),
    o('Grüne Puffer', [['jacket', '#2f7d4a'], ['pants', '#161616'], ['sneaker', '#f2f2f2']], { street: 3, sport: 1 }),
    o('Rost & Senf', [['coat', '#a6502b'], ['knit', '#c9a227'], ['jeans', '#4a6f9a'], ['boot', '#6b4a2f']], { retro: 3, boho: 1 }),
    o('Rosé & Flieder', [['coat', '#e8d5da'], ['knit', '#ffffff'], ['skirt', '#b9a3d6'], ['boot', '#efe6d2']], { romantisch: 3 }),
  ] },
  { scene: 'Sport & Alltag', options: [
    o('Hellblau & Schwarz', [['knit', '#9cc3e6'], ['pants', '#222222'], ['sneaker', '#ffffff']], { sport: 3, minimal: 1 }),
    o('Orange Statement', [['tee', '#e07a2e'], ['pants', '#6b6b4a'], ['sneaker', '#161616'], ['cap', '#e07a2e']], { street: 3 }),
    o('Weiß & Grau', [['tee', '#ffffff'], ['pants', '#8a8a8a'], ['sneaker', '#ffffff']], { minimal: 2, sport: 2 }),
    o('All Black', [['tee', '#141414'], ['shorts', '#141414'], ['boot', '#111111'], ['bag', '#3a3a3a']], { edgy: 2, street: 2 }),
  ] },
  { scene: 'Urlaub am Meer', options: [
    o('Leinenkleid', [['dress', '#faf8f2'], ['sandal', '#b98a55'], ['hat', '#d6c3a0'], ['bag', '#c9a227']], { boho: 3, romantisch: 1 }),
    o('Türkis-Hemd', [['shirt', '#2fa6a6'], ['shorts', '#efe6d2'], ['sandal', '#6b4a2f'], ['hat', '#efe6d2']], { retro: 3, street: 1 }),
    o('Weiß & Navy', [['shirt', '#ffffff'], ['shorts', '#1c2a4a'], ['loafer', '#b98a55']], { klassisch: 3, minimal: 1 }),
    o('Gelb & Petrol', [['tee', '#ecd04a'], ['shorts', '#1f5f66'], ['sneaker', '#ffffff'], ['cap', '#ffffff']], { sport: 3 }),
  ] },
  { scene: 'Date-Night', options: [
    o('Bluse & Bordeaux', [['blouse', '#ffffff'], ['skirt', '#6d1a2a'], ['heel', '#6d1a2a']], { romantisch: 2, klassisch: 1, retro: 1 }),
    o('Schwarzes Kleid', [['dress', '#141414'], ['jacket', '#141414'], ['boot', '#111111']], { edgy: 3, minimal: 1 }),
    o('Sand-Töne', [['shirt', '#efe9df'], ['pants', '#d6cfc4'], ['loafer', '#ffffff']], { minimal: 3 }),
    o('Bomber & Denim', [['tee', '#ffffff'], ['jacket', '#6b6b2e'], ['jeans', '#4a6f9a'], ['sneaker', '#ffffff']], { street: 2, retro: 1 }),
  ] },
  { scene: 'Dein Traum-Lieblingsteil', options: [
    o('Wildlederjacke', [['jacket', '#7a5230'], ['tee', '#ffffff'], ['jeans', '#4a6f9a'], ['boot', '#6b4a2f']], { retro: 2, boho: 2 }),
    o('Beiger Trench', [['coat', '#d6c3a0'], ['shirt', '#ffffff'], ['pants', '#1c2a4a'], ['loafer', '#1a1a1a']], { klassisch: 2, minimal: 2 }),
    o('Rote Sneaker', [['tee', '#ffffff'], ['pants', '#161616'], ['sneaker', '#c0282d'], ['cap', '#c0282d']], { street: 2, sport: 2 }),
    o('Flieder-Kleid', [['dress', '#b9a3d6'], ['sandal', '#ffffff'], ['bag', '#ffffff']], { romantisch: 3 }),
  ] },
];

/**
 * @param {(object|null)[]} answers gewählte Outfits (null = übersprungen)
 * @returns Profil mit auf Maximum=1 normierten Stil- und Palettengewichten
 */
export function computeProfile(answers) {
  const weights = Object.fromEntries(Object.keys(ARCHETYPES).map((k) => [k, 0]));
  const palette = Object.fromEntries(Object.keys(FAMILIES).map((k) => [k, 0]));
  let answered = 0;
  for (const a of answers) {
    if (!a) continue;
    answered++;
    for (const [k, v] of Object.entries(a.weights)) weights[k] += v;
    for (const p of a.pieces) palette[describeColor(p.color).family] += 1;
  }
  const norm = (obj) => {
    const max = Math.max(...Object.values(obj));
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, max > 0 ? +(v / max).toFixed(3) : 0]));
  };
  const w = norm(weights);
  const top = Object.entries(w).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return { weights: w, palette: norm(palette), top, answered, completedAt: Date.now() };
}
