// Verde Vintage Server: liefert die App aus und stellt /api/* für die Claude-Analyse bereit.
// Der API-Schlüssel bleibt hier auf dem Server (Umgebungsvariable ANTHROPIC_API_KEY).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClient, analyzeImage, evaluateItem, ClaudeError, MODEL } from './claude.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BODY = 4 * 1024 * 1024; // Fotos kommen komprimiert (~100–300 KB)
const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_10MIN || 40);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json',
};
// Nur diese Dateien/Ordner werden ausgeliefert – nie server/, .git, Tests usw.
const PUBLIC_FILES = new Set(['/index.html', '/manifest.webmanifest', '/sw.js']);
const PUBLIC_DIRS = ['/css/', '/js/', '/icons/'];

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isJson ? 'application/json; charset=utf-8' : headers['Content-Type'] || 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function serveStatic(req, res) {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return send(res, 400, 'Bad Request'); }
  if (p === '/') p = '/index.html';
  const allowed = PUBLIC_FILES.has(p) || PUBLIC_DIRS.some((d) => p.startsWith(d));
  const file = path.join(ROOT, p);
  if (!allowed || !file.startsWith(ROOT + path.sep) || p.includes('..')) return send(res, 404, 'Not Found');
  try {
    const data = await readFile(file);
    send(res, 200, data, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': p === '/sw.js' ? 'no-cache' : 'public, max-age=300',
    });
  } catch {
    send(res, 404, 'Not Found');
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new ClaudeError(413, 'Bild ist zu groß.')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new ClaudeError(400, 'Ungültiges JSON.')); }
    });
    req.on('error', reject);
  });
}

// Einfache Begrenzung pro IP, damit niemand über deinen Server Kosten erzeugt.
function makeLimiter(limit, windowMs = 10 * 60 * 1000) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= limit) { hits.set(key, arr); return false; }
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    return true;
  };
}

export function createServer({ client = makeClient(), rateLimit = RATE_LIMIT } = {}) {
  const allow = makeLimiter(rateLimit);
  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (!pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed');
      return serveStatic(req, res);
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ai: !!client, model: client ? MODEL : null });
    }
    const handler = { '/api/analyze': 'analyze', '/api/evaluate': 'evaluate' }[pathname];
    if (!handler || req.method !== 'POST') return send(res, 404, { error: 'Unbekannter Endpunkt.' });
    if (!client) return send(res, 503, { error: 'KI ist auf diesem Server nicht eingerichtet.' });
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'JSON erwartet.' });

    const ip = (process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress;
    if (!allow(ip)) return send(res, 429, { error: 'Zu viele Anfragen. Bitte in ein paar Minuten nochmal.' });

    try {
      const body = await readJson(req);
      const result = handler === 'analyze'
        ? await analyzeImage(client, body.image)
        : await evaluateItem(client, body);
      send(res, 200, result, { 'Cache-Control': 'no-store' });
    } catch (err) {
      if (err instanceof ClaudeError) return send(res, err.status, { error: err.message });
      console.error('Unerwarteter Fehler:', err?.message);
      send(res, 500, { error: 'Interner Fehler.' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  const server = createServer();
  server.listen(port, () => {
    console.log(`Verde Vintage läuft auf http://localhost:${port}`);
    console.log(process.env.ANTHROPIC_API_KEY ? `KI aktiv (${MODEL})` : 'KI aus: ANTHROPIC_API_KEY nicht gesetzt – App läuft im manuellen Modus.');
  });
}
