// Typen, die Server und Client teilen.

export type Tier = "mainstream" | "selten" | "rar" | "outlier";

export const TIER_META: Record<Tier, { label: string; points: number }> = {
  mainstream: { label: "Mainstream", points: 25 },
  selten: { label: "Selten", points: 50 },
  rar: { label: "Rar", points: 80 },
  outlier: { label: "Outlier", points: 100 },
};

export interface QuestionView {
  id: string;
  category: string;
  prompt: string;
  answerCount: number;
}

export interface AnswerShare {
  answer: string;
  share: number; // 0..1
  tier: Tier;
}

export interface Judgement {
  input: string;
  correct: boolean;
  matched: string | null; // kanonische Antwort
  share: number | null; // 0..1
  tier: Tier | null;
  points: number;
}

export interface RevealInfo {
  question: QuestionView;
  topAnswers: AnswerShare[];
  hiddenGems: AnswerShare[]; // seltene Antworten, die möglich gewesen wären
}

// ---------- Solo ----------

export interface SoloState {
  sessionId: string;
  lives: number;
  score: number;
  round: number;
  question: QuestionView;
  endsAt: number; // epoch ms
  serverNow: number;
  timeLimitMs: number;
}

export interface SoloAnswerResult {
  judgement: Judgement;
  reveal: RevealInfo;
  lives: number;
  score: number;
  gameOver: boolean;
  stats: SoloStats;
}

export interface SoloStats {
  rounds: number;
  correct: number;
  tiers: Record<Tier, number>;
  best: { answer: string; share: number; prompt: string } | null;
}

// ---------- Lobby ----------

export type LobbyPhase = "waiting" | "question" | "reveal" | "finished";

export interface LobbySettings {
  rounds: number;
  timeLimitSec: number;
  categories: string[]; // leer = alle
}

export interface PlayerView {
  id: string;
  name: string;
  score: number;
  crowns: number;
  connected: boolean;
  isHost: boolean;
  answered: boolean;
}

export interface RoundResultEntry {
  playerId: string;
  name: string;
  judgement: Judgement;
  duplicate: boolean;
  winner: boolean;
  bonus: number;
  total: number;
}

export interface LobbyView {
  code: string;
  phase: LobbyPhase;
  settings: LobbySettings;
  players: PlayerView[];
  round: number;
  question: QuestionView | null;
  endsAt: number | null;
  serverNow: number;
  results: RoundResultEntry[] | null;
  reveal: RevealInfo | null;
  categories: string[];
}

export interface ServerToClient {
  "lobby:state": (state: LobbyView) => void;
  "lobby:error": (message: string) => void;
}

export interface ClientToServer {
  "lobby:create": (
    payload: { name: string; playerId: string },
    ack: (res: { ok: true; code: string } | { ok: false; error: string }) => void,
  ) => void;
  "lobby:join": (
    payload: { code: string; name: string; playerId: string },
    ack: (res: { ok: true; code: string } | { ok: false; error: string }) => void,
  ) => void;
  "lobby:leave": () => void;
  "lobby:settings": (settings: Partial<LobbySettings>) => void;
  "lobby:start": () => void;
  "lobby:answer": (text: string) => void;
  "lobby:next": () => void;
  "lobby:restart": () => void;
  "lobby:kick": (playerId: string) => void;
}
