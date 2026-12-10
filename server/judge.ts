import type { Judgement } from "../shared/types.ts";
import { matchAnswer, type CompiledQuestion } from "./match.ts";
import { pointsForTier, tierForShare, type RarityStore } from "./rarity.ts";

export interface JudgeResult {
  judgement: Judgement;
  index: number | null;
}

/** Bewertet eine Antwort. Seltenheit wird VOR dem Zählen berechnet. */
export function judge(store: RarityStore, q: CompiledQuestion, input: string): JudgeResult {
  const trimmed = input.trim().slice(0, 80);
  const index = trimmed ? matchAnswer(q, trimmed) : null;
  if (index === null) {
    return {
      index: null,
      judgement: { input: trimmed, correct: false, matched: null, share: null, tier: null, points: 0 },
    };
  }
  const share = store.share(q.def.id, index);
  const tier = tierForShare(share);
  return {
    index,
    judgement: {
      input: trimmed,
      correct: true,
      matched: q.answers[index].canonical,
      share,
      tier,
      points: pointsForTier(tier),
    },
  };
}

/** Zieht Fragen ohne Wiederholung, mischt neu, wenn der Pool leer ist. */
export class QuestionDeck {
  private queue: CompiledQuestion[] = [];
  private lastId: string | null = null;

  constructor(private source: () => CompiledQuestion[]) {}

  next(): CompiledQuestion {
    if (this.queue.length === 0) {
      const fresh = [...this.source()];
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
      }
      if (fresh.length > 1 && fresh[fresh.length - 1].def.id === this.lastId) {
        [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
      }
      this.queue = fresh;
    }
    const q = this.queue.pop()!;
    this.lastId = q.def.id;
    return q;
  }
}
