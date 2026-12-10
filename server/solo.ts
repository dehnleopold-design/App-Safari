import { randomUUID } from "node:crypto";
import type { SoloAnswerResult, SoloState, SoloStats } from "../shared/types.ts";
import { judge, QuestionDeck } from "./judge.ts";
import { viewOf, type Bank, type RarityStore } from "./rarity.ts";
import type { CompiledQuestion } from "./match.ts";

export const SOLO_LIVES = 3;
export const SOLO_TIME_MS = 30_000;
const GRACE_MS = 1_500; // Netzwerk-Latenz
const SESSION_TTL_MS = 60 * 60 * 1000;

interface SoloSession {
  id: string;
  deck: QuestionDeck;
  lives: number;
  score: number;
  round: number;
  current: CompiledQuestion | null;
  startedAt: number;
  answered: boolean;
  touchedAt: number;
  stats: SoloStats;
}

export class SoloManager {
  private sessions = new Map<string, SoloSession>();

  constructor(private bank: Bank, private store: RarityStore) {
    setInterval(() => this.gc(), 5 * 60 * 1000).unref();
  }

  start(categories: string[] = []): SoloState {
    const pool = categories.length
      ? this.bank.questions.filter((q) => categories.includes(q.def.category))
      : this.bank.questions;
    const source = pool.length ? pool : this.bank.questions;
    const s: SoloSession = {
      id: randomUUID(),
      deck: new QuestionDeck(() => source),
      lives: SOLO_LIVES,
      score: 0,
      round: 0,
      current: null,
      startedAt: 0,
      answered: true,
      touchedAt: Date.now(),
      stats: { rounds: 0, correct: 0, tiers: { mainstream: 0, selten: 0, rar: 0, outlier: 0 }, best: null },
    };
    this.sessions.set(s.id, s);
    return this.advance(s);
  }

  next(id: string): SoloState | { error: string } {
    const s = this.sessions.get(id);
    if (!s) return { error: "Session nicht gefunden" };
    if (s.lives <= 0) return { error: "Spiel vorbei" };
    if (!s.answered) return this.stateOf(s); // gleiche Frage erneut ausliefern
    return this.advance(s);
  }

  answer(id: string, text: string): SoloAnswerResult | { error: string } {
    const s = this.sessions.get(id);
    if (!s || !s.current) return { error: "Session nicht gefunden" };
    if (s.answered) return { error: "Bereits beantwortet" };
    s.answered = true;
    s.touchedAt = Date.now();
    const late = Date.now() > s.startedAt + SOLO_TIME_MS + GRACE_MS;
    const q = s.current;
    const { judgement, index } = judge(this.store, q, late ? "" : text);
    if (late) judgement.input = text.trim().slice(0, 80);

    s.stats.rounds += 1;
    if (judgement.correct && index !== null) {
      this.store.record(q.def.id, index);
      s.score += judgement.points;
      s.stats.correct += 1;
      s.stats.tiers[judgement.tier!] += 1;
      if (!s.stats.best || judgement.share! < s.stats.best.share) {
        s.stats.best = { answer: judgement.matched!, share: judgement.share!, prompt: q.def.prompt };
      }
    } else {
      s.lives -= 1;
    }
    const reveal = this.store.reveal(q, index !== null ? new Set([index]) : undefined);
    return { judgement, reveal, lives: s.lives, score: s.score, gameOver: s.lives <= 0, stats: s.stats };
  }

  private advance(s: SoloSession): SoloState {
    s.current = s.deck.next();
    s.round += 1;
    s.startedAt = Date.now();
    s.answered = false;
    s.touchedAt = Date.now();
    return this.stateOf(s);
  }

  private stateOf(s: SoloSession): SoloState {
    return {
      sessionId: s.id,
      lives: s.lives,
      score: s.score,
      round: s.round,
      question: viewOf(s.current!),
      endsAt: s.startedAt + SOLO_TIME_MS,
      serverNow: Date.now(),
      timeLimitMs: SOLO_TIME_MS,
    };
  }

  private gc() {
    const now = Date.now();
    for (const [id, s] of this.sessions) if (now - s.touchedAt > SESSION_TTL_MS) this.sessions.delete(id);
  }
}
