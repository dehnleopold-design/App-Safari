// „Über dich“-Bogen: Alter, Größen, Passform, Budget. Fließt in die Stilberatung ein.

export const ABOUT_FIELDS = [
  { key: 'age', label: 'Alter', type: 'chips', options: ['unter 18', '18–24', '25–34', '35–44', '45–54', '55+'] },
  { key: 'fashion', label: 'Welche Mode trägst du?', type: 'chips', options: ['Damenmode', 'Herrenmode', 'Beides'] },
  { key: 'height', label: 'Körpergröße', type: 'number', unit: 'cm', min: 120, max: 230, placeholder: 'z. B. 175' },
  { key: 'sizeTop', label: 'Größe Oberteile', type: 'chips', options: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'] },
  { key: 'sizeBottom', label: 'Hosengröße', type: 'text', placeholder: 'z. B. W32/L32 oder 38', maxLength: 20 },
  { key: 'shoe', label: 'Schuhgröße (EU)', type: 'number', min: 30, max: 52, step: 0.5, placeholder: 'z. B. 42' },
  { key: 'fit', label: 'Wie soll es sitzen?', type: 'chips', options: ['eng', 'normal', 'locker', 'oversized'] },
  { key: 'budget', label: 'Budget pro Teil', type: 'chips', options: ['bis 20 €', '20–50 €', '50–100 €', 'über 100 €'] },
  { key: 'shopping', label: 'Wo kaufst du meistens?', type: 'chips', options: ['Second-Hand', 'Neu', 'Beides'] },
];

export const BUDGET_MAX = { 'bis 20 €': 20, '20–50 €': 50, '50–100 €': 100, 'über 100 €': Infinity };

/** Bereinigt Eingaben (auch aus dem Speicher geladene). */
export function cleanAbout(raw) {
  const out = {};
  const r = raw && typeof raw === 'object' ? raw : {};
  for (const f of ABOUT_FIELDS) {
    const v = r[f.key];
    if (f.type === 'chips' && f.options.includes(v)) out[f.key] = v;
    if (f.type === 'number') {
      const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
      if (v !== '' && v != null && Number.isFinite(n) && n >= f.min && n <= f.max) out[f.key] = n;
    }
    if (f.type === 'text' && typeof v === 'string' && v.trim()) out[f.key] = v.trim().slice(0, f.maxLength);
  }
  return out;
}

/** Kurzfassung für Claude, z. B. „Alter 25–34; Größe Oberteile M; …“. */
export function aboutSummary(about) {
  const a = cleanAbout(about);
  return ABOUT_FIELDS.filter((f) => a[f.key] !== undefined)
    .map((f) => `${f.label}: ${a[f.key]}${f.unit ? ' ' + f.unit : ''}`)
    .join('; ');
}

/** Hinweis, wenn ein Preis über dem Budget liegt (null, wenn nichts zu sagen ist). */
const euro = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

export function budgetNote(price, about) {
  const max = BUDGET_MAX[about?.budget];
  if (!Number.isFinite(price) || price <= 0 || !max || max === Infinity) return null;
  return price > max
    ? { tone: 'bad', text: `${euro(price)} € liegt über deinem Budget (${about.budget}).` }
    : { tone: 'good', text: `${euro(price)} € passt in dein Budget (${about.budget}).` };
}
