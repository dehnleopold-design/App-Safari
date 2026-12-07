import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';

// Simulierter Claude-Client: merkt sich die Anfrage, liefert vorgegebene Antwort.
function fakeClient(reply) {
  const calls = [];
  return {
    calls,
    beta: { messages: { create: async (params) => { calls.push(params); return typeof reply === 'function' ? reply(params) : reply; } } },
  };
}
const ok = (obj) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(obj) }] });
const IMG = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg').toString('base64');

async function start(opts) {
  const server = createServer(opts);
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, raw) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(body) });
  return { server, base, post };
}

const ANALYSIS = {
  is_clothing: true, category: 'outer', type: 'jacket', name: 'Rostrote Cordjacke', main_color_hex: '#A6502B',
  accent_colors_hex: ['#efe6d2', 'kein-hex', '#111111', '#222222'], pattern: false, pattern_description: '',
  material: 'Cord', fit: 'gerade', styles: ['retro', 'boho', 'quatsch'], seasons: ['herbst'], formality: 'locker',
  quality_notes: 'Leichte Abnutzung an den Ärmeln.', confidence: 'hoch',
};

let s;
const fake = fakeClient((p) => (p.system.includes('Bilderkennung') ? ok(ANALYSIS) : ok({
  headline: 'Starkes Teil für deinen Retro-Stil.', pros: ['Passt zu deinen Jeans'], cons: [],
  outfit_ideas: [{ title: 'Herbst-Casual', item_ids: ['a', 'erfunden'], occasion: 'Alltag', why: 'Erdtöne harmonieren.' },
    { title: 'Nur Erfundenes', item_ids: ['gibt-es-nicht'], occasion: '', why: '' }],
  wardrobe_gap: '', tip: 'Cord auf links waschen.',
})));
before(async () => { s = await start({ client: fake, rateLimit: 100 }); });
after(() => s.server.close());

test('Health meldet KI aktiv', async () => {
  const r = await (await fetch(s.base + '/api/health')).json();
  assert.equal(r.ai, true);
  assert.equal(r.model, 'claude-sonnet-5-5');
});

test('Statische Dateien: nur App-Dateien, kein Server-Code', async () => {
  assert.equal((await fetch(s.base + '/')).status, 200);
  assert.equal((await fetch(s.base + '/js/app.js')).status, 200);
  for (const p of ['/server/server.js', '/server/claude.js', '/.git/config', '/js/../server/claude.js', '/js/%2e%2e/server/claude.js', '/package.json']) {
    assert.equal((await fetch(s.base + p)).status, 404, p);
  }
});

test('Analyse: Anfrage an Sonnet 5.5 mit Fallback, Antwort wird bereinigt', async () => {
  const r = await s.post('/api/analyze', { image: IMG });
  assert.equal(r.status, 200);
  const a = await r.json();
  assert.equal(a.category, 'outer');
  assert.equal(a.main_color_hex, '#a6502b');
  assert.deepEqual(a.accent_colors_hex, ['#efe6d2', '#111111']);
  assert.deepEqual(a.styles, ['retro', 'boho']);
  const call = fake.calls.at(-1);
  assert.equal(call.model, 'claude-sonnet-5-5');
  assert.equal(call.fallbacks, 'default');
  assert.deepEqual(call.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(call.output_config.format.type, 'json_schema');
  assert.equal(call.messages[0].content[0].source.media_type, 'image/jpeg');
});

test('Analyse: ungültiges Bild → 400, ohne Claude-Aufruf', async () => {
  const n = fake.calls.length;
  assert.equal((await s.post('/api/analyze', { image: 'javascript:alert(1)' })).status, 400);
  assert.equal((await s.post('/api/analyze', null, '{kaputt')).status, 400);
  assert.equal(fake.calls.length, n);
});

test('Stilberatung: erfundene Teile-IDs werden verworfen', async () => {
  const r = await s.post('/api/evaluate', {
    item: { category: 'outer', colorNames: ['Rost'], styles: ['retro'] },
    wardrobe: [{ id: 'a', category: 'bottom', name: 'Blue Jeans', colorNames: ['Jeansblau'] }],
    profile: { top: ['retro'], palette: ['Erdig'] },
    score: { total: 78, goodMatches: 1, duplicate: false },
  });
  const e = await r.json();
  assert.equal(r.status, 200);
  assert.equal(e.outfit_ideas.length, 1);
  assert.deepEqual(e.outfit_ideas[0].item_ids, ['a']);
  assert.match(fake.calls.at(-1).messages[0].content, /id=a, Kategorie=bottom, Name="Blue Jeans"/);
});

test('Ablehnung durch Claude → 422 mit Klartext', async () => {
  const t = await start({ client: fakeClient({ stop_reason: 'refusal', content: [] }) });
  const r = await t.post('/api/analyze', { image: IMG });
  assert.equal(r.status, 422);
  assert.match((await r.json()).error, /abgelehnt/);
  t.server.close();
});

test('Ohne API-Schlüssel: Health false, API 503, App läuft', async () => {
  const t = await start({ client: null });
  assert.equal((await (await fetch(t.base + '/api/health')).json()).ai, false);
  assert.equal((await t.post('/api/analyze', { image: IMG })).status, 503);
  assert.equal((await fetch(t.base + '/index.html')).status, 200);
  t.server.close();
});

test('Rate-Limit und Größenlimit', async () => {
  const t = await start({ client: fakeClient(ok(ANALYSIS)), rateLimit: 2 });
  assert.equal((await t.post('/api/analyze', { image: IMG })).status, 200);
  assert.equal((await t.post('/api/analyze', { image: IMG })).status, 200);
  assert.equal((await t.post('/api/analyze', { image: IMG })).status, 429);
  t.server.close();
  const u = await start({ client: fakeClient(ok(ANALYSIS)) });
  const big = JSON.stringify({ image: 'data:image/jpeg;base64,' + 'A'.repeat(5 * 1024 * 1024) });
  const r = await u.post('/api/analyze', null, big).catch(() => ({ status: 413 }));
  assert.equal(r.status, 413);
  u.server.close();
});
