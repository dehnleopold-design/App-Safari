// Claude-Anbindung für den eigenen Server (Claude API mit Schlüssel).
import Anthropic from '@anthropic-ai/sdk';
import {
  ANALYZE_SCHEMA, EVALUATE_SCHEMA, ANALYZE_INSTRUCTIONS, EVALUATE_INSTRUCTIONS,
  cleanAnalysis, cleanEvaluation, buildEvaluationInput,
} from '../js/ai-schema.js';

export { cleanAnalysis, cleanEvaluation };
export const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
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

// ---------- Öffentliche Funktionen ----------
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export async function analyzeImage(client, imageDataUrl) {
  const m = DATA_URL.exec(imageDataUrl || '');
  if (!m) throw new ClaudeError(400, 'Bild fehlt oder hat ein ungültiges Format.');
  const raw = await ask(client, {
    system: ANALYZE_INSTRUCTIONS,
    effort: 'low',
    schema: ANALYZE_SCHEMA,
    content: [
      { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } },
      { type: 'text', text: 'Beschreibe das Kleidungsstück auf diesem Foto.' },
    ],
  });
  return cleanAnalysis(raw);
}

export async function evaluateItem(client, payload) {
  const built = buildEvaluationInput(payload);
  if (!built) throw new ClaudeError(400, 'Teil fehlt.');
  const raw = await ask(client, { system: EVALUATE_INSTRUCTIONS, effort: 'medium', schema: EVALUATE_SCHEMA, content: built.text });
  return cleanEvaluation(raw, built.wardrobeIds);
}
