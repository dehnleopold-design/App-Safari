import { openStore } from './store.js';
import { ABOUT_FIELDS, cleanAbout, aboutSummary, budgetNote } from './about.js';
import { ARCHETYPES, ROUNDS, computeProfile } from './quiz.js';
import { CATEGORIES, scoreItem, COMPAT, itemHarmony, GOOD_MATCH } from './scoring.js';
import { describeColor, FAMILIES } from './color.js';
import { outfitSVG, itemSVG, svgDataUrl, CATEGORY_DEFAULT_TYPE } from './garments.js';
import { processPhoto } from './image.js';
import { demoItems } from './demo.js';
import { checkAI, analyzeImage, evaluateWithAI, mergePalette, aiBackend } from './ai.js';

let store = null;

const state = {
  profile: null,
  about: null,
  aboutDraft: null,
  items: [],
  quiz: { round: 0, answers: [] },
  draft: null,    // Teil, das gerade erfasst wird
  result: null,   // letzte Bewertung
  filter: 'all',
  ai: { available: false, enabled: true },
};

const aiOn = () => state.ai.available && state.ai.enabled;

const $view = document.getElementById('view');
const $nav = document.getElementById('nav');

// ---------- Helfer ----------
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
const route_ = () => { const h = location.hash.slice(1); return h.startsWith('teil-') ? ['teil', h.slice(5)] : [h, null]; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pct = (v) => Math.round(v * 100);

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 1800);
  setTimeout(() => t.remove(), 2300);
}

// Speichern mit sichtbarer Fehlermeldung statt stillem Datenverlust.
async function save(fn) {
  try { await fn(); return true; } catch (e) {
    console.error(e);
    toast('Speichern fehlgeschlagen – bitte nochmal versuchen.');
    return false;
  }
}

// Bestätigung ohne confirm() (in claude.ai gesperrt): erster Tipp scharf schalten, zweiter löst aus.
function armed(el, label) {
  if (el.dataset.armed) return true;
  el.dataset.armed = '1';
  const old = el.textContent;
  el.textContent = label;
  setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = old; } }, 4000);
  return false;
}

function itemTitle(item) {
  return item.name || `${describeColor(item.colors[0]).name} · ${CATEGORIES[item.category]}`;
}

function thumb(item, cls = 'thumb') {
  const src = item.image || svgDataUrl(itemSVG(item.type || CATEGORY_DEFAULT_TYPE[item.category], item.colors[0]));
  return `<img class="${cls}" src="${src}" alt="${esc(itemTitle(item))}" loading="lazy">`;
}

const ornament = '<div class="ornament"><span>✦</span></div>';

function captureButton(mode, label, cls = 'btn btn-primary') {
  return `<label class="${cls}">${label}<input type="file" accept="image/*" capture="environment" data-capture="${mode}" hidden></label>`;
}

// ---------- Ansichten ----------
function viewWelcome() {
  return `
  <section class="welcome">
    <img src="icons/icon.svg" class="logo-xl" alt="">
    <h1 class="brand">Verde Vintage</h1>
    <p class="claim">Kauf nur, was zu dir passt.</p>
    ${ornament}
    <ol class="steps">
      <li><b>Kurz vorstellen</b><span>Alter, Größen, Budget – damit die Beratung passt.</span></li>
      <li><b>Stil finden</b><span>10 schnelle Runden: tipp an, was dir gefällt.</span></li>
      <li><b>Schrank scannen</b><span>Fotografiere deine Lieblingsteile.</span></li>
      <li><b>Im Laden prüfen</b><span>Foto vom Teil – und du weißt, ob es passt.</span></li>
    </ol>
    <button class="btn btn-primary btn-lg" data-action="start-bogen">Los geht’s</button>
  </section>`;
}

function viewBogen() {
  const a = state.aboutDraft || (state.aboutDraft = { ...(state.about || {}) });
  const field = (f) => {
    if (f.type === 'chips') {
      return `<div class="chips">${f.options.map((o) => `<button class="chip ${a[f.key] === o ? 'on' : ''}" data-action="about-chip" data-k="${f.key}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    }
    const attrs = f.type === 'number'
      ? 'type="text" inputmode="decimal" maxlength="5"'
      : `type="text" maxlength="${f.maxLength}"`;
    return `<div class="unit-input"><input class="input" ${attrs} id="about-${f.key}" data-about="${f.key}" placeholder="${esc(f.placeholder || '')}" value="${esc(a[f.key] ?? '')}">${f.unit ? `<span>${f.unit}</span>` : ''}</div>`;
  };
  return `
  <section class="bogen">
    <p class="eyebrow">Schritt 1 von 2</p>
    <h1 class="title">Erzähl kurz von dir</h1>
    <p class="muted">Alles freiwillig. Damit prüft die Stilberatung Größe, Passform und Budget. Gespeichert wird es ${store?.kind === 'cloud' ? 'privat in deinem Claude-Konto' : 'nur auf diesem Gerät'}.</p>
    ${ABOUT_FIELDS.map((f) => `<div class="field"><label class="field-label" ${f.type !== 'chips' ? `for="about-${f.key}"` : ''}>${f.label}</label>${field(f)}</div>`).join('')}
    <button class="btn btn-primary btn-lg" data-action="save-bogen">${state.profile ? 'Speichern' : 'Weiter zum Stil-Quiz'}</button>
    ${state.profile ? '' : '<button class="link center" data-action="skip-bogen">Überspringen</button>'}
  </section>`;
}

function viewQuiz() {
  const { round } = state.quiz;
  const r = ROUNDS[round];
  return `
  <section class="quiz">
    <div class="quiz-top">
      <button class="link" data-action="quiz-back" ${round === 0 ? 'disabled' : ''}>← Zurück</button>
      <span class="muted">${round + 1} / ${ROUNDS.length}</span>
    </div>
    <div class="progress"><div style="width:${(round / ROUNDS.length) * 100}%"></div></div>
    <p class="eyebrow">Was würdest du anziehen?</p>
    <h2 class="scene">${esc(r.scene)}</h2>
    <div class="outfit-grid">
      ${r.options.map((opt, i) => `
        <button class="outfit-card" data-action="quiz-pick" data-i="${i}">
          ${outfitSVG(opt.pieces)}
          <span>${esc(opt.title)}</span>
        </button>`).join('')}
    </div>
    <button class="link center" data-action="quiz-skip">Keins davon – überspringen</button>
  </section>`;
}

function bars(weights, labels, limit = 99) {
  return Object.entries(weights).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k, v]) => `
    <div class="bar-row"><span>${labels[k]}</span><div class="bar"><div style="width:${pct(v)}%"></div></div></div>`).join('');
}

function viewProfile() {
  const p = state.profile;
  if (!p) return viewWelcome();
  const main = ARCHETYPES[p.top[0]];
  const second = p.top[1] ? ARCHETYPES[p.top[1]] : null;
  return `
  <section>
    <p class="eyebrow">Dein Stil</p>
    <h1 class="title">${main.label}${second ? ` <em>mit einem Hauch ${second.label}</em>` : ''}</h1>
    <p>${main.desc}</p>
    <div class="card">
      <h3>Schlüsselteile für dich</h3>
      <div class="chips static">${main.keys.map((k) => `<span class="chip">${k}</span>`).join('')}</div>
    </div>
    ${ornament}
    <div class="card">
      <h3>Über dich</h3>
      <p class="small">${esc(aboutSummary(state.about)) || 'Noch keine Angaben.'}</p>
      <button class="btn btn-small btn-ghost" data-action="start-bogen">Angaben bearbeiten</button>
    </div>
    <h3>Stil-Mix</h3>
    ${bars(Object.fromEntries(Object.entries(p.weights).filter(([, v]) => v > 0)), Object.fromEntries(Object.entries(ARCHETYPES).map(([k, a]) => [k, a.label])))}
    <h3>Deine Farbpalette</h3>
    ${bars(p.palette, FAMILIES)}
    <div class="stack">
      ${state.items.length ? '' : '<button class="btn btn-primary" data-action="load-demo">Beispiel-Schrank laden</button>'}
      ${captureButton('wardrobe', 'Eigenes Teil einscannen', state.items.length ? 'btn btn-primary' : 'btn btn-ghost')}
      <button class="btn btn-ghost" data-action="start-quiz">Quiz wiederholen</button>
    </div>
    <div class="card">
      <h3>KI-Erkennung mit Claude</h3>
      ${state.ai.available ? `
        <p class="small">${aiBackend() === 'claude' ? 'Läuft über dein Claude-Konto und zählt zu deiner Claude-Nutzung.' : 'Läuft über den Server dieser App.'} Fotos werden zur Analyse an Claude gesendet. Für die Stilberatung geht nur eine Textliste deines Schranks mit – keine Fotos.</p>
        <button class="btn btn-small ${state.ai.enabled ? 'btn-primary' : 'btn-ghost'}" data-action="toggle-ai">${state.ai.enabled ? 'Eingeschaltet' : 'Ausgeschaltet'}</button>`
      : `<p class="small muted">${window.claude ? 'Claude ist in dieser Ansicht gerade nicht verfügbar' : 'Auf diesem Server nicht eingerichtet'} – die App läuft im manuellen Modus.</p>`}
      <p class="small muted">Gespeichert ${store?.kind === 'cloud' ? 'privat in deinem Claude-Konto – nur du siehst deinen Schrank, auf allen Geräten.' : 'nur in diesem Browser auf diesem Gerät.'}</p>
    </div>
    <div class="stack">
      <button class="link danger" data-action="reset-all">Alle Daten löschen</button>
    </div>
  </section>`;
}

function viewScan() {
  const n = state.items.length;
  return `
  <section class="scan-home">
    <p class="eyebrow">Im Laden?</p>
    <h1 class="title">Fotografier das Teil.<br><em>Wir sagen dir, ob es passt.</em></h1>
    ${captureButton('scan', '<span class="cam">◉</span> Teil scannen', 'btn btn-primary btn-xl')}
    <p class="muted center">Tipp: Teil mittig und möglichst formatfüllend fotografieren.</p>
    ${aiOn() ? '<p class="center ai-pill">✦ Claude erkennt Art, Material und Stil automatisch</p>' : ''}
    ${ornament}
    <div class="card stat-card">
      <div><b>${n}</b><span>Teile im Schrank</span></div>
      <div><b>${state.profile ? ARCHETYPES[state.profile.top[0]].label : '–'}</b><span>Dein Stil</span></div>
    </div>
    ${n < 5 ? `<div class="card hint">
        <p>${n ? 'Je mehr Teile im Schrank sind, desto genauer die Bewertung.' : 'Dein Schrank ist noch leer – ohne ihn kann die App nur deinen Stil bewerten.'}</p>
        <div class="row">
          ${captureButton('wardrobe', 'Teil hinzufügen', 'btn btn-small')}
          ${n ? '' : '<button class="btn btn-small btn-ghost" data-action="load-demo">Beispiel-Schrank</button>'}
        </div></div>` : ''}
    ${state.result ? `<button class="link center" data-action="show-result">Letzte Bewertung ansehen →</button>` : ''}
  </section>`;
}

function aiCard(d) {
  if (d.aiStatus === 'loading') {
    return `<div class="card ai-card loading"><div class="spinner small"></div><p>Claude erkennt das Teil …</p></div>`;
  }
  if (d.aiStatus === 'error') {
    return `<div class="card ai-card warn"><p><b>KI-Erkennung fehlgeschlagen:</b> ${esc(d.aiError)}<br>Bitte die Angaben unten selbst wählen.</p>
      <button class="btn btn-small btn-ghost" data-action="retry-analyze">Nochmal versuchen</button></div>`;
  }
  const a = d.ai;
  if (!a) return '';
  if (!a.is_clothing) {
    return `<div class="card ai-card warn"><p>Claude erkennt auf dem Foto kein Kleidungsstück. Fotografiere das Teil mittig und formatfüllend – oder wähle die Angaben unten selbst.</p></div>`;
  }
  const facts = [
    ['Material', a.material], ['Schnitt', a.fit], ['Muster', a.pattern ? a.pattern_description || 'ja' : 'uni'],
    ['Anlass', a.formality], ['Saison', a.seasons.join(', ')],
  ].filter(([, v]) => v && v !== 'unklar');
  return `<div class="card ai-card">
    <p class="ai-label">✦ Von Claude erkannt <span class="conf ${a.confidence}">Sicherheit: ${a.confidence}</span></p>
    <h3>${esc(a.name)}</h3>
    <dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${a.quality_notes ? `<p class="muted small">${esc(a.quality_notes)}</p>` : ''}
    <p class="muted small">Alles unten ist vorausgefüllt – korrigier gern, wenn etwas nicht stimmt.</p>
  </div>`;
}

function viewCapture() {
  const d = state.draft;
  if (!d) return viewScan();
  const isScan = d.mode === 'scan';
  const styleIds = Object.keys(ARCHETYPES);
  return `
  <section class="capture">
    <button class="link" data-action="cancel-draft">← Abbrechen</button>
    <h2 class="title">${isScan ? 'Kurz bestätigen' : 'Neues Teil'}</h2>
    <div class="photo-wrap"><img src="${d.image}" alt="Foto"></div>
    ${aiCard(d)}

    <h3>Hauptfarbe <small>antippen, um zu wählen</small></h3>
    <div class="swatches">
      ${d.palette.map((c, i) => `
        <button class="swatch ${i === d.main ? 'on' : ''}" style="--c:${c.hex}" data-action="pick-color" data-i="${i}">
          <span></span><small>${describeColor(c.hex).name}</small>
        </button>`).join('')}
      <label class="swatch custom" title="Eigene Farbe">
        <span>+</span><small>Andere</small>
        <input type="color" data-input="custom-color" value="${d.palette[d.main]?.hex || '#888888'}">
      </label>
    </div>

    <h3>Kategorie</h3>
    <div class="chips">
      ${Object.entries(CATEGORIES).map(([k, l]) => `<button class="chip ${d.category === k ? 'on' : ''}" data-action="set-cat" data-v="${k}">${l}</button>`).join('')}
    </div>

    <h3>Muster</h3>
    <div class="chips">
      <button class="chip ${!d.pattern ? 'on' : ''}" data-action="set-pattern" data-v="0">Uni</button>
      <button class="chip ${d.pattern ? 'on' : ''}" data-action="set-pattern" data-v="1">Gemustert</button>
    </div>

    <h3>Stil <small>optional, mehrere möglich</small></h3>
    <div class="chips">
      ${styleIds.map((k) => `<button class="chip ${d.styles.includes(k) ? 'on' : ''}" data-action="toggle-style" data-v="${k}">${ARCHETYPES[k].label}</button>`).join('')}
    </div>

    ${isScan ? `<h3>Preis <small>optional, für den Budget-Check</small></h3>
      <div class="unit-input"><input class="input" type="text" inputmode="decimal" maxlength="9" data-input="price" placeholder="z. B. 24,90" value="${d.price ?? ''}"><span>€</span></div>` : ''}
    ${isScan ? '' : `<h3>Name <small>optional</small></h3>
      <input class="input" data-input="name" placeholder="z. B. Lieblingsjeans" value="${esc(d.name)}">`}

    <button class="btn btn-primary btn-lg sticky-cta" data-action="${isScan ? 'evaluate' : 'save-item'}" ${d.category ? '' : 'disabled'}>
      ${d.category ? (isScan ? 'Bewerten' : 'In den Schrank') : 'Kategorie wählen'}
    </button>
  </section>`;
}

function draftColors(d) {
  const main = d.palette[d.main].hex;
  const accents = d.ai?.accent_colors_hex?.length
    ? d.ai.accent_colors_hex
    : d.palette.filter((_, i) => i !== d.main).slice(0, 2).map((c) => c.hex);
  return [main, ...accents.slice(0, 2)];
}

function draftToItem(d, id) {
  return {
    id, name: d.name.trim(), category: d.category, colors: draftColors(d), pattern: d.pattern, styles: d.styles,
    image: d.image, createdAt: Date.now(),
    type: d.ai?.is_clothing ? d.ai.type : undefined,
    material: d.ai?.material && d.ai.material !== 'unklar' ? d.ai.material : undefined,
    ai: d.ai || undefined,
    price: d.price,
  };
}

function scoreRing(total, key) {
  const r = 52, c = 2 * Math.PI * r;
  return `
  <svg class="ring ${key}" viewBox="0 0 120 120">
    <circle cx="60" cy="60" r="${r}" class="ring-bg"/>
    <circle cx="60" cy="60" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - total / 100)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="66" text-anchor="middle">${total}</text>
  </svg>`;
}

function stylistCard(res) {
  const st = res.stylist;
  if (!st) return '';
  if (st.status === 'loading') {
    return `<div class="card ai-card loading"><div class="spinner small"></div><p>Claude schaut sich deinen Schrank an …</p></div>`;
  }
  if (st.status === 'error') {
    return `<div class="card ai-card warn"><p><b>Stilberatung nicht verfügbar:</b> ${esc(st.error)}</p>
      <button class="btn btn-small btn-ghost" data-action="retry-stylist">Nochmal versuchen</button></div>`;
  }
  const a = st.data;
  const byId = new Map(state.items.map((i) => [i.id, i]));
  const list = (arr, cls) => arr.length ? `<ul class="reasons">${arr.map((t) => `<li class="${cls}">${esc(t)}</li>`).join('')}</ul>` : '';
  return `<div class="card ai-card">
    <p class="ai-label">✦ Stilberatung von Claude</p>
    <h3 class="ai-headline">${esc(a.headline)}</h3>
    ${list(a.pros, 'good')}${list(a.cons, 'bad')}
    ${a.outfit_ideas.map((o) => `
      <div class="ai-outfit">
        <p><b>${esc(o.title)}</b>${o.occasion ? ` <span class="muted">· ${esc(o.occasion)}</span>` : ''}</p>
        <div class="outfit-items">
          <figure class="new">${thumb(res.item)}<figcaption>Neu</figcaption></figure>
          ${o.item_ids.map((id) => byId.get(id)).filter(Boolean).map((p) => `<figure>${thumb(p)}<figcaption>${esc(itemTitle(p))}</figcaption></figure>`).join('')}
        </div>
        ${o.why ? `<p class="muted small">${esc(o.why)}</p>` : ''}
      </div>`).join('')}
    ${a.wardrobe_gap ? `<p><b>Im Schrank:</b> ${esc(a.wardrobe_gap)}</p>` : ''}
    ${a.tip ? `<p><b>Tipp:</b> ${esc(a.tip)}</p>` : ''}
  </div>`;
}

function viewResult() {
  const res = state.result;
  if (!res) return viewScan();
  const { item, score: s } = res;
  const parts = [
    ['Farbharmonie', s.parts.color], ['Kombinierbarkeit', s.parts.combo],
    ['Stil-Fit', s.parts.style], ['Paletten-Fit', s.parts.palette],
  ];
  return `
  <section class="result">
    <div class="result-head">
      <img class="result-photo" src="${item.image}" alt="">
      <div>
        ${scoreRing(s.total, s.verdict.key)}
      </div>
    </div>
    <h1 class="verdict ${s.verdict.key}">${s.verdict.label}</h1>
    <p class="center muted">${s.verdict.sub}${s.lowConfidence ? ' <b>(vorläufig)</b>' : ''}</p>

    <div class="card">
      ${parts.map(([l, v]) => `<div class="bar-row"><span>${l}</span>${v === null ? '<em class="muted">keine Daten</em>' : `<div class="bar"><div style="width:${pct(v)}%"></div></div>`}</div>`).join('')}
    </div>

    <ul class="reasons">
      ${[...s.reasons, budgetNote(item.price, state.about)].filter(Boolean).map((r) => `<li class="${r.tone}">${esc(r.text)}</li>`).join('')}
    </ul>

    ${stylistCard(res)}

    ${s.outfits.length ? `${ornament}<h3>So kombinierst du es</h3>
      ${s.outfits.map((o, i) => `
        <div class="outfit-row">
          <div class="outfit-items">
            <figure class="new">${thumb(item)}<figcaption>Neu</figcaption></figure>
            ${o.pieces.map((p) => `<figure>${thumb(p)}<figcaption>${esc(itemTitle(p))}</figcaption></figure>`).join('')}
          </div>
          <span class="badge">${pct(o.score)}%</span>
        </div>`).join('')}` : ''}

    ${s.good.length ? `<h3>Passt zu</h3>
      <div class="mini-grid">${s.good.slice(0, 8).map((m) => `
        <a href="#teil-${m.item.id}" class="mini">${thumb(m.item)}<span>${esc(m.relation)}</span></a>`).join('')}</div>` : ''}

    <div class="stack">
      <button class="btn btn-primary" data-action="buy">Gekauft – in den Schrank</button>
      ${captureButton('scan', 'Nächstes Teil scannen', 'btn btn-ghost')}
    </div>
  </section>`;
}

function viewWardrobe() {
  const f = state.filter;
  const items = state.items.filter((i) => f === 'all' || i.category === f).sort((a, b) => b.createdAt - a.createdAt);
  return `
  <section>
    <div class="row between">
      <div><p class="eyebrow">Kleiderschrank</p><h1 class="title">${state.items.length} Teile</h1></div>
      ${captureButton('wardrobe', '+ Teil', 'btn btn-small btn-primary')}
    </div>
    <div class="chips scroll">
      <button class="chip ${f === 'all' ? 'on' : ''}" data-action="filter" data-v="all">Alle</button>
      ${Object.entries(CATEGORIES).map(([k, l]) => {
        const n = state.items.filter((i) => i.category === k).length;
        return `<button class="chip ${f === k ? 'on' : ''}" data-action="filter" data-v="${k}">${l} <small>${n}</small></button>`;
      }).join('')}
    </div>
    ${items.length ? `<div class="grid">${items.map((i) => `
      <a class="item-card" href="#teil-${i.id}">
        ${thumb(i)}
        <div class="item-meta"><span class="dot" style="background:${i.colors[0]}"></span>${esc(itemTitle(i))}</div>
      </a>`).join('')}</div>`
    : `<div class="empty">
        <p>${state.items.length ? 'Keine Teile in dieser Kategorie.' : 'Noch leer. Scanne deine Lieblingsteile ein – oder probier die App mit einem Beispiel-Schrank aus.'}</p>
        ${state.items.length ? '' : '<button class="btn btn-ghost" data-action="load-demo">Beispiel-Schrank laden</button>'}
      </div>`}
    ${state.items.some((i) => i.demo) ? '<button class="link center danger" data-action="remove-demo">Beispiel-Teile entfernen</button>' : ''}
  </section>`;
}

function viewItem(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return viewWardrobe();
  const matches = state.items
    .filter((i) => i.id !== id && COMPAT[item.category].includes(i.category))
    .map((i) => ({ item: i, ...itemHarmony(item, i) }))
    .filter((m) => m.score >= GOOD_MATCH)
    .sort((a, b) => b.score - a.score);
  return `
  <section>
    <a class="link" href="#schrank">← Schrank</a>
    <div class="photo-wrap">${thumb(item, 'detail-img')}</div>
    <h1 class="title">${esc(itemTitle(item))}</h1>
    <div class="chips static">
      <span class="chip">${CATEGORIES[item.category]}</span>
      <span class="chip">${item.pattern ? 'Gemustert' : 'Uni'}</span>
      ${item.styles.map((s) => `<span class="chip">${ARCHETYPES[s].label}</span>`).join('')}
    </div>
    <div class="swatches static">${item.colors.map((c) => `<div class="swatch"><span style="background:${c}"></span><small>${describeColor(c).name}</small></div>`).join('')}</div>
    ${ornament}
    <h3>Passt zu ${matches.length} Teil${matches.length === 1 ? '' : 'en'}</h3>
    ${matches.length ? `<div class="mini-grid">${matches.map((m) => `<a href="#teil-${m.item.id}" class="mini">${thumb(m.item)}<span>${esc(m.relation)}</span></a>`).join('')}</div>`
      : '<p class="muted">Noch keine guten Kombipartner im Schrank.</p>'}
    <button class="btn btn-ghost danger" data-action="delete-item" data-id="${item.id}">Teil löschen</button>
  </section>`;
}

// ---------- Router ----------
function render() {
  if (!state.loaded) { $view.innerHTML = '<div class="loading-page"><div class="spinner"></div><p>Lade deinen Schrank …</p></div>'; $nav.hidden = true; return; }
  const [route, param] = route_();
  if (!state.profile && !['welcome', 'bogen', 'quiz'].includes(route)) { location.hash = '#welcome'; return; }

  const views = {
    welcome: viewWelcome, bogen: viewBogen, quiz: viewQuiz, stil: viewProfile, scan: viewScan,
    erfassen: viewCapture, ergebnis: viewResult, schrank: viewWardrobe, teil: () => viewItem(param),
  };
  $view.innerHTML = (views[route] || viewScan)();
  $view.dataset.route = route;

  const navRoute = { teil: 'schrank', ergebnis: 'scan', bogen: 'stil', erfassen: state.draft?.mode === 'wardrobe' ? 'schrank' : 'scan' }[route] || route;
  $nav.hidden = ['welcome', 'quiz'].includes(route) || (route === 'bogen' && !state.profile);
  $nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.route === navRoute));
}

// ---------- Aktionen ----------
async function finishQuiz() {
  state.profile = computeProfile(state.quiz.answers);
  await save(() => store.putProfile(state.profile));
  go('#stil');
}

const actions = {
  'start-bogen': () => { state.aboutDraft = null; go('#bogen'); },
  'about-chip': (el) => {
    const a = state.aboutDraft, k = el.dataset.k;
    a[k] = a[k] === el.dataset.v ? undefined : el.dataset.v; // nochmal tippen = abwählen
    render();
  },
  'save-bogen': async () => {
    const about = cleanAbout(state.aboutDraft);
    if (!(await save(() => store.putAbout(about)))) return;
    state.about = about;
    state.aboutDraft = null;
    if (state.profile) { toast('Gespeichert'); go('#stil'); } else { state.quiz = { round: 0, answers: [] }; go('#quiz'); }
  },
  'skip-bogen': () => { state.aboutDraft = null; state.quiz = { round: 0, answers: [] }; go('#quiz'); },
  'start-quiz': () => { state.quiz = { round: 0, answers: [] }; go('#quiz'); },
  'quiz-pick': (el) => {
    el.classList.add('picked');
    const { round } = state.quiz;
    state.quiz.answers[round] = ROUNDS[round].options[+el.dataset.i];
    setTimeout(() => advanceQuiz(), 220);
  },
  'quiz-skip': () => { state.quiz.answers[state.quiz.round] = null; advanceQuiz(); },
  'quiz-back': () => { if (state.quiz.round > 0) { state.quiz.round--; render(); } },

  'pick-color': (el) => { state.draft.main = +el.dataset.i; render(); },
  'set-cat': (el) => { state.draft.category = el.dataset.v; render(); },
  'set-pattern': (el) => { state.draft.pattern = el.dataset.v === '1'; render(); },
  'toggle-style': (el) => {
    const s = state.draft.styles, v = el.dataset.v;
    state.draft.styles = s.includes(v) ? s.filter((x) => x !== v) : [...s, v];
    render();
  },
  'cancel-draft': () => { const m = state.draft?.mode; state.draft = null; go(m === 'wardrobe' ? '#schrank' : '#scan'); },

  'save-item': async () => {
    const d = state.draft;
    const item = draftToItem(d, uid());
    if (!(await save(() => store.putItem(item)))) return;
    state.items.push(item);
    state.draft = null;
    toast('Im Schrank gespeichert');
    go('#schrank');
  },
  evaluate: () => {
    const d = state.draft;
    const item = draftToItem(d, 'scan-' + uid());
    state.result = { item, score: scoreItem(item, state.items, state.profile), stylist: null };
    state.draft = null;
    go('#ergebnis');
    requestStylist();
  },
  'show-result': () => {
    // Neu berechnen, falls sich der Schrank geändert hat
    const { item } = state.result;
    state.result.score = scoreItem(item, state.items, state.profile);
    go('#ergebnis');
    if (!state.result.stylist?.data) requestStylist();
  },
  buy: async () => {
    const item = { ...state.result.item, id: uid(), createdAt: Date.now() };
    if (!(await save(() => store.putItem(item)))) return;
    state.items.push(item);
    state.result = null;
    toast('Glückwunsch zum Fund! Im Schrank gespeichert.');
    go('#schrank');
  },

  'retry-analyze': () => runAnalysis(),
  'retry-stylist': () => requestStylist(),
  'toggle-ai': async () => {
    state.ai.enabled = !state.ai.enabled;
    await save(() => store.putSettings({ aiEnabled: state.ai.enabled }));
    render();
  },
  filter: (el) => { state.filter = el.dataset.v; render(); },
  'delete-item': async (el) => {
    if (!armed(el, 'Wirklich löschen?')) return;
    if (!(await save(() => store.deleteItem(el.dataset.id)))) return;
    state.items = state.items.filter((i) => i.id !== el.dataset.id);
    toast('Gelöscht');
    go('#schrank');
  },
  'load-demo': async () => {
    const demo = demoItems().filter((d) => !state.items.some((i) => i.id === d.id));
    for (const d of demo) if (!(await save(() => store.putItem(d)))) return;
    state.items.push(...demo);
    toast(`${demo.length} Beispiel-Teile geladen`);
    go('#schrank');
  },
  'remove-demo': async () => {
    for (const i of state.items.filter((x) => x.demo)) await save(() => store.deleteItem(i.id));
    state.items = state.items.filter((x) => !x.demo);
    render();
  },
  'reset-all': async () => {
    if (!armed(el, 'Wirklich alles löschen? Nochmal tippen')) return;
    if (!(await save(() => store.clearAll()))) return;
    Object.assign(state, { profile: null, about: null, items: [], result: null, draft: null });
    go('#welcome');
  },
};

async function runAnalysis() {
  const d = state.draft;
  if (!d) return;
  const token = d.token;
  d.aiStatus = 'loading';
  render();
  try {
    const a = await analyzeImage(d.aiPhoto);
    if (state.draft?.token !== token) return; // Nutzer ist weitergegangen
    d.ai = a;
    d.aiStatus = 'done';
    if (a.is_clothing) {
      const merged = mergePalette(d.palette, a);
      d.palette = merged.palette;
      d.main = merged.main;
      d.category = a.category;
      d.pattern = a.pattern;
      if (a.styles.length) d.styles = a.styles;
      if (!d.name) d.name = a.name;
    }
  } catch (err) {
    if (state.draft?.token !== token) return;
    d.aiStatus = 'error';
    d.aiError = err.message;
    if (err.fatal) state.ai.available = false;
  }
  if (location.hash === '#erfassen') render();
}

async function requestStylist() {
  const res = state.result;
  if (!res || !aiOn()) return;
  res.stylist = { status: 'loading' };
  if (location.hash === '#ergebnis') render();
  try {
    const data = await evaluateWithAI(res.item, state.items, state.profile, res.score, aboutSummary(state.about));
    if (state.result !== res) return;
    res.stylist = { status: 'done', data };
  } catch (err) {
    if (state.result !== res) return;
    res.stylist = { status: 'error', error: err.message };
    if (err.fatal) state.ai.available = false;
  }
  if (location.hash === '#ergebnis') render();
}

function advanceQuiz() {
  state.quiz.round++;
  if (state.quiz.round >= ROUNDS.length) {
    if (!state.quiz.answers.some(Boolean)) {
      toast('Wähl mindestens ein Outfit, damit wir deinen Stil erkennen.');
      state.quiz = { round: 0, answers: [] };
      render();
      return;
    }
    finishQuiz();
  } else render();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  e.preventDefault();
  actions[el.dataset.action]?.(el);
});

document.addEventListener('input', (e) => {
  const ak = e.target.dataset.about;
  if (ak && state.aboutDraft) { state.aboutDraft[ak] = e.target.value; return; }
  const key = e.target.dataset.input;
  if (!key || !state.draft) return;
  if (key === 'name') state.draft.name = e.target.value;
  if (key === 'price') { const n = parseFloat(e.target.value.replace(',', '.')); state.draft.price = Number.isFinite(n) && n > 0 ? n : undefined; }
});

document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.input === 'custom-color' && state.draft) {
    state.draft.palette.unshift({ hex: t.value, weight: 0 });
    state.draft.main = 0;
    render();
    return;
  }
  if (!t.dataset.capture || !t.files?.[0]) return;
  const mode = t.dataset.capture;
  document.body.classList.add('busy');
  try {
    const { image, palette, aiPhoto } = await processPhoto(t.files[0]);
    const top = state.profile?.top[0];
    state.draft = {
      mode, image, aiPhoto,
      palette: palette.length ? palette : [{ hex: '#888888', weight: 1 }],
      main: 0, category: null, pattern: false,
      styles: mode === 'wardrobe' && top ? [top] : [],
      name: '',
      token: uid(),
      ai: null, aiStatus: null, aiError: '',
    };
    go('#erfassen');
    if (aiOn()) runAnalysis();
  } catch (err) {
    toast(err.message);
  } finally {
    document.body.classList.remove('busy');
    t.value = '';
  }
});

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

(async function init() {
  render();
  store = await openStore();
  try {
    const data = await store.loadAll();
    state.profile = data.profile;
    state.about = data.about ? cleanAbout(data.about) : null;
    state.items = data.items;
    state.ai.enabled = data.aiEnabled;
  } catch {
    toast('Dein Schrank konnte nicht geladen werden.');
  }
  state.loaded = true;
  if (!location.hash) location.hash = state.profile ? '#scan' : '#welcome';
  else render();
  checkAI().then((ok) => { state.ai.available = ok; if (ok) render(); });
  // Offline-Cache nur für die eigenständige Version (in claude.ai nicht erlaubt)
  if (!window.claude && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
