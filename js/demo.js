// Beispiel-Schrank zum Ausprobieren ohne eigene Fotos.
import { itemSVG, svgDataUrl } from './garments.js';

const DEMO = [
  ['Weißes Shirt', 'tee', 'top', ['#f7f7f5'], ['minimal', 'klassisch']],
  ['Navy Strick', 'knit', 'top', ['#1c2a4a'], ['klassisch']],
  ['Senf-Pullover', 'knit', 'top', ['#c9a227'], ['retro']],
  ['Gestreifte Bluse', 'blouse', 'top', ['#efe6d2', '#1c2a4a'], ['romantisch'], true],
  ['Blue Jeans', 'jeans', 'bottom', ['#4a6f9a'], ['street', 'retro']],
  ['Beige Chino', 'pants', 'bottom', ['#c9b38e'], ['klassisch']],
  ['Schwarze Hose', 'pants', 'bottom', ['#161616'], ['minimal', 'edgy']],
  ['Oliv Midirock', 'skirt', 'bottom', ['#6b6b2e'], ['boho']],
  ['Weiße Sneaker', 'sneaker', 'shoes', ['#f7f7f5'], ['minimal', 'street']],
  ['Braune Boots', 'boot', 'shoes', ['#6b4a2f'], ['boho', 'retro']],
  ['Camel Mantel', 'coat', 'outer', ['#b98a55'], ['klassisch']],
  ['Jeansjacke', 'jacket', 'outer', ['#5a7fa8'], ['retro', 'street']],
  ['Leder-Tasche', 'bag', 'accessory', ['#7a5230'], ['klassisch', 'boho']],
];

export function demoItems() {
  const now = Date.now();
  return DEMO.map(([name, type, category, colors, styles, pattern], i) => ({
    id: `demo-${i}`,
    name, category, colors, styles, pattern: !!pattern, type,
    image: svgDataUrl(itemSVG(type, colors[0])),
    createdAt: now - i * 1000,
    demo: true,
  }));
}
