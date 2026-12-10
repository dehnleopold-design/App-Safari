import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { TIER_META, type AnswerShare, type QuestionView, type RevealInfo, type Tier } from "../shared/types.ts";
import { QUESTIONS } from "./questions.ts";
import { compileQuestion, matchAnswer, type CompiledQuestion } from "./match.ts";

/** Pseudo-Beobachtungen für den Prior (Cold-Start-Glättung). */
export const PRIOR_WEIGHT = 40;
const ZIPF_S = 0.9;

export function tierForShare(share: number): Tier {
  if (share >= 0.15) return "mainstream";
  if (share >= 0.05) return "selten";
  if (share >= 0.01) return "rar";
  return "outlier";
}

export function pointsForTier(tier: Tier): number {
  return TIER_META[tier].points;
}

function zipfPrior(n: number): number[] {
  const raw = Array.from({ length: n }, (_, i) => 1 / Math.pow(i + 1, ZIPF_S));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((x) => x / sum);
}

export interface Bank {
  questions: CompiledQuestion[];
  byId: Map<string, CompiledQuestion>;
  priors: Map<string, number[]>;
}

export function buildBank(): Bank {
  const questions = QUESTIONS.map(compileQuestion);
  const byId = new Map(questions.map((q) => [q.def.id, q]));
  const priors = new Map(questions.map((q) => [q.def.id, zipfPrior(q.answers.length)]));
  return { questions, byId, priors };
}

export function viewOf(q: CompiledQuestion): QuestionView {
  return { id: q.def.id, category: q.def.category, prompt: q.def.prompt, answerCount: q.answers.length };
}

/** Persistente Antwortzähler (SQLite) mit In-Memory-Cache. */
export class RarityStore {
  private db: DatabaseSync;
  private counts = new Map<string, number[]>();
  private totals = new Map<string, number>();
  private insert;

  constructor(private bank: Bank, file: string) {
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS answer_stats (
        question_id TEXT NOT NULL,
        answer TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (question_id, answer)
      );
    `);
    this.insert = this.db.prepare(`
      INSERT INTO answer_stats (question_id, answer, count) VALUES (?, ?, 1)
      ON CONFLICT(question_id, answer) DO UPDATE SET count = count + 1
    `);
    for (const q of bank.questions) {
      this.counts.set(q.def.id, new Array(q.answers.length).fill(0));
      this.totals.set(q.def.id, 0);
    }
    const rows = this.db.prepare("SELECT question_id, answer, count FROM answer_stats").all() as {
      question_id: string; answer: string; count: number;
    }[];
    for (const row of rows) {
      const q = bank.byId.get(row.question_id);
      if (!q) continue;
      // Über den Kanon matchen, damit Umbenennungen im Pool nicht alles zerstören
      const idx = matchAnswer(q, row.answer);
      if (idx === null) continue;
      this.counts.get(q.def.id)![idx] += row.count;
      this.totals.set(q.def.id, this.totals.get(q.def.id)! + row.count);
    }
  }

  share(questionId: string, index: number): number {
    const prior = this.bank.priors.get(questionId)![index];
    const count = this.counts.get(questionId)![index];
    const total = this.totals.get(questionId)!;
    return (count + PRIOR_WEIGHT * prior) / (total + PRIOR_WEIGHT);
  }

  record(questionId: string, index: number): void {
    const q = this.bank.byId.get(questionId)!;
    this.counts.get(questionId)![index] += 1;
    this.totals.set(questionId, this.totals.get(questionId)! + 1);
    this.insert.run(questionId, q.answers[index].canonical);
  }

  totalAnswers(questionId: string): number {
    return this.totals.get(questionId) ?? 0;
  }

  reveal(q: CompiledQuestion, exclude: Set<number> = new Set()): RevealInfo {
    const all: (AnswerShare & { index: number })[] = q.answers.map((a) => {
      const share = this.share(q.def.id, a.index);
      return { index: a.index, answer: a.canonical, share, tier: tierForShare(share) };
    });
    const sorted = [...all].sort((a, b) => b.share - a.share);
    const topAnswers = sorted.slice(0, 5).map(strip);
    const rare = sorted.filter((a) => !exclude.has(a.index) && (a.tier === "outlier" || a.tier === "rar"));
    const pool = rare.length >= 3 ? rare : sorted.slice(-6).filter((a) => !exclude.has(a.index));
    const hiddenGems = shuffle(pool).slice(0, 3).sort((a, b) => a.share - b.share).map(strip);
    return { question: viewOf(q), topAnswers, hiddenGems };
  }
}

function strip(a: AnswerShare & { index: number }): AnswerShare {
  return { answer: a.answer, share: a.share, tier: a.tier };
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
