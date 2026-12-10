import type { QuestionDef } from "./questions.ts";

const ARTICLES = new Set(["der", "die", "das", "den", "dem", "des", "ein", "eine", "the", "a", "an", "le", "la", "il"]);

function baseClean(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+#&\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripArticle(s: string): string {
  const parts = s.split(" ");
  if (parts.length > 1 && ARTICLES.has(parts[0])) return parts.slice(1).join(" ");
  return s;
}

/**
 * Liefert alle Normalformen eines Strings: einmal mit ä→ae (Österreich → oesterreich),
 * einmal ohne (osterreich). So passen beide Schreibweisen.
 */
export function normalizeVariants(raw: string): string[] {
  const withE = raw
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue");
  const out = new Set<string>();
  for (const v of [raw, withE]) {
    const c = stripArticle(baseClean(v));
    if (c) out.add(c);
    // Variante ohne Leerzeichen/Bindestriche ("T Rex" == "TRex")
    const compact = c.replace(/\s/g, "");
    if (compact) out.add(compact);
  }
  return [...out];
}

export function levenshtein(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,
        prev[j - 1] + 1,
        diag + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diag = tmp;
      if (prev[j] < rowMin) rowMin = prev[j];
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length];
}

export interface CompiledAnswer {
  index: number;
  canonical: string;
}

export interface CompiledQuestion {
  def: QuestionDef;
  answers: CompiledAnswer[];
  exact: Map<string, number>; // normalisiert -> answer index
  keys: { key: string; index: number }[];
}

export function compileQuestion(def: QuestionDef): CompiledQuestion {
  const exact = new Map<string, number>();
  const answers: CompiledAnswer[] = [];
  const keys: { key: string; index: number }[] = [];
  const seenCanon = new Set<string>();
  for (const entry of def.answers) {
    const [canonical, ...aliases] = entry.split("|").map((s) => s.trim());
    const canonKey = normalizeVariants(canonical)[0];
    if (seenCanon.has(canonKey)) continue; // Duplikate tolerieren
    seenCanon.add(canonKey);
    const index = answers.length;
    answers.push({ index, canonical });
    for (const name of [canonical, ...aliases]) {
      for (const key of normalizeVariants(name)) {
        if (!exact.has(key)) {
          exact.set(key, index);
          keys.push({ key, index });
        }
      }
    }
  }
  return { def, answers, exact, keys };
}

/** Gibt den Index der erkannten Antwort zurück, sonst null. */
export function matchAnswer(q: CompiledQuestion, input: string): number | null {
  const variants = normalizeVariants(input.slice(0, 80));
  if (variants.length === 0) return null;
  for (const v of variants) {
    const hit = q.exact.get(v);
    if (hit !== undefined) return hit;
  }
  // Fuzzy: nur bei ausreichender Länge und eindeutig bestem Treffer
  let best = Infinity;
  let bestIdx: number | null = null;
  let tie = false;
  for (const v of variants) {
    if (v.length < 5) continue;
    const allowed = v.length >= 9 ? 2 : 1;
    for (const { key, index } of q.keys) {
      if (key.length < 4) continue;
      const d = levenshtein(v, key, allowed);
      if (d > allowed) continue;
      if (d < best) {
        best = d;
        bestIdx = index;
        tie = false;
      } else if (d === best && index !== bestIdx) {
        tie = true;
      }
    }
  }
  if (bestIdx === null || tie) return null;
  return bestIdx;
}
