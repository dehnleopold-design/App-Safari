import type { Server, Socket } from "socket.io";
import type {
  ClientToServer,
  Judgement,
  LobbyPhase,
  LobbySettings,
  LobbyView,
  RevealInfo,
  RoundResultEntry,
  ServerToClient,
} from "../shared/types.ts";
import { CATEGORIES } from "./questions.ts";
import { judge, QuestionDeck } from "./judge.ts";
import { viewOf, type Bank, type RarityStore } from "./rarity.ts";
import type { CompiledQuestion } from "./match.ts";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS = 12;
const ROUND_OPTIONS = [5, 7, 10, 15];
const TIME_OPTIONS = [20, 30, 45];
const WIN_BONUS = 20;
const GRACE_MS = 1_000;
const EMPTY_TTL_MS = 10 * 60 * 1000;

interface Player {
  id: string;
  name: string;
  score: number;
  crowns: number;
  socketId: string | null;
  joinedAt: number;
}

interface Lobby {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  phase: LobbyPhase;
  settings: LobbySettings;
  round: number;
  deck: QuestionDeck;
  current: CompiledQuestion | null;
  endsAt: number | null;
  answers: Map<string, string>;
  results: RoundResultEntry[] | null;
  reveal: RevealInfo | null;
  timer: NodeJS.Timeout | null;
  emptySince: number | null;
}

type IO = Server<ClientToServer, ServerToClient>;
type Sock = Socket<ClientToServer, ServerToClient, Record<string, never>, { playerId?: string; code?: string }>;

export function cleanName(raw: unknown): string {
  const s = String(raw ?? "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
  return s;
}

export class LobbyManager {
  private lobbies = new Map<string, Lobby>();

  constructor(private io: IO, private bank: Bank, private store: RarityStore) {
    setInterval(() => this.gc(), 60 * 1000).unref();
  }

  attach(socket: Sock) {
    socket.on("lobby:create", (payload, ack) => {
      const name = cleanName(payload?.name);
      const playerId = String(payload?.playerId ?? "").slice(0, 64);
      if (!name) return ack({ ok: false, error: "Bitte gib einen Namen ein." });
      if (!playerId) return ack({ ok: false, error: "Ungültige Spieler-ID." });
      this.leaveCurrent(socket);
      const lobby = this.createLobby(playerId);
      this.addPlayer(lobby, socket, playerId, name);
      ack({ ok: true, code: lobby.code });
      this.broadcast(lobby);
    });

    socket.on("lobby:join", (payload, ack) => {
      const code = String(payload?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const name = cleanName(payload?.name);
      const playerId = String(payload?.playerId ?? "").slice(0, 64);
      const lobby = this.lobbies.get(code);
      if (!lobby) return ack({ ok: false, error: "Diese Lobby gibt es nicht (mehr)." });
      if (!playerId) return ack({ ok: false, error: "Ungültige Spieler-ID." });
      const existing = lobby.players.get(playerId);
      if (!existing) {
        if (!name) return ack({ ok: false, error: "Bitte gib einen Namen ein." });
        if (lobby.players.size >= MAX_PLAYERS) return ack({ ok: false, error: "Die Lobby ist voll." });
      }
      if (socket.data.code !== code) this.leaveCurrent(socket);
      this.addPlayer(lobby, socket, playerId, existing ? existing.name : name);
      ack({ ok: true, code });
      this.broadcast(lobby);
    });

    socket.on("lobby:leave", () => this.leaveCurrent(socket, true));

    socket.on("lobby:settings", (patch) => {
      const lobby = this.hostLobby(socket);
      if (!lobby || lobby.phase !== "waiting") return;
      if (patch?.rounds && ROUND_OPTIONS.includes(patch.rounds)) lobby.settings.rounds = patch.rounds;
      if (patch?.timeLimitSec && TIME_OPTIONS.includes(patch.timeLimitSec)) lobby.settings.timeLimitSec = patch.timeLimitSec;
      if (Array.isArray(patch?.categories)) {
        lobby.settings.categories = patch.categories.filter((c): c is string => CATEGORIES.includes(c as never));
        lobby.deck = this.makeDeck(lobby);
      }
      this.broadcast(lobby);
    });

    socket.on("lobby:start", () => {
      const lobby = this.hostLobby(socket);
      if (!lobby || lobby.phase !== "waiting") return;
      if (this.connectedCount(lobby) < 1) return;
      for (const p of lobby.players.values()) { p.score = 0; p.crowns = 0; }
      lobby.round = 0;
      this.startRound(lobby);
    });

    socket.on("lobby:answer", (text) => {
      const lobby = this.memberLobby(socket);
      if (!lobby || lobby.phase !== "question") return;
      const pid = socket.data.playerId!;
      if (lobby.answers.has(pid)) return;
      if (lobby.endsAt && Date.now() > lobby.endsAt + GRACE_MS) return;
      lobby.answers.set(pid, String(text ?? "").slice(0, 80));
      const everyone = [...lobby.players.values()].filter((p) => p.socketId).every((p) => lobby.answers.has(p.id));
      if (everyone) this.resolveRound(lobby);
      else this.broadcast(lobby);
    });

    socket.on("lobby:next", () => {
      const lobby = this.hostLobby(socket);
      if (!lobby || lobby.phase !== "reveal") return;
      if (lobby.round >= lobby.settings.rounds) {
        lobby.phase = "finished";
        this.broadcast(lobby);
      } else {
        this.startRound(lobby);
      }
    });

    socket.on("lobby:restart", () => {
      const lobby = this.hostLobby(socket);
      if (!lobby || lobby.phase !== "finished") return;
      lobby.phase = "waiting";
      lobby.round = 0;
      lobby.results = null;
      lobby.reveal = null;
      lobby.current = null;
      for (const p of lobby.players.values()) { p.score = 0; p.crowns = 0; }
      // Getrennte Spieler fliegen beim Neustart raus
      for (const [id, p] of lobby.players) if (!p.socketId) lobby.players.delete(id);
      this.broadcast(lobby);
    });

    socket.on("lobby:kick", (targetId) => {
      const lobby = this.hostLobby(socket);
      if (!lobby || targetId === lobby.hostId) return;
      const target = lobby.players.get(targetId);
      if (!target) return;
      lobby.players.delete(targetId);
      lobby.answers.delete(targetId);
      if (target.socketId) {
        const s = this.io.sockets.sockets.get(target.socketId) as Sock | undefined;
        if (s) {
          s.leave(lobby.code);
          s.data.code = undefined;
          s.emit("lobby:error", "Du wurdest aus der Lobby entfernt.");
        }
      }
      this.broadcast(lobby);
    });

    socket.on("disconnect", () => {
      const lobby = this.memberLobby(socket);
      if (!lobby) return;
      const p = lobby.players.get(socket.data.playerId!);
      if (p && p.socketId === socket.id) p.socketId = null;
      this.afterPresenceChange(lobby);
    });
  }

  // ---------- intern ----------

  private createLobby(hostId: string): Lobby {
    let code = "";
    do {
      code = Array.from({ length: 5 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");
    } while (this.lobbies.has(code));
    const lobby: Lobby = {
      code,
      hostId,
      players: new Map(),
      phase: "waiting",
      settings: { rounds: 7, timeLimitSec: 30, categories: [] },
      round: 0,
      deck: null as unknown as QuestionDeck,
      current: null,
      endsAt: null,
      answers: new Map(),
      results: null,
      reveal: null,
      timer: null,
      emptySince: null,
    };
    lobby.deck = this.makeDeck(lobby);
    this.lobbies.set(code, lobby);
    return lobby;
  }

  private makeDeck(lobby: Lobby): QuestionDeck {
    const cats = lobby.settings.categories;
    const pool = cats.length ? this.bank.questions.filter((q) => cats.includes(q.def.category)) : this.bank.questions;
    const source = pool.length ? pool : this.bank.questions;
    return new QuestionDeck(() => source);
  }

  private addPlayer(lobby: Lobby, socket: Sock, playerId: string, name: string) {
    let p = lobby.players.get(playerId);
    if (!p) {
      p = { id: playerId, name: this.uniqueName(lobby, name), score: 0, crowns: 0, socketId: null, joinedAt: Date.now() };
      lobby.players.set(playerId, p);
    }
    // Falls derselbe Spieler noch mit altem Socket verbunden ist: übernehmen
    p.socketId = socket.id;
    socket.data.playerId = playerId;
    socket.data.code = lobby.code;
    socket.join(lobby.code);
    lobby.emptySince = null;
    if (!lobby.players.get(lobby.hostId)?.socketId) lobby.hostId = playerId;
  }

  private uniqueName(lobby: Lobby, name: string): string {
    const taken = new Set([...lobby.players.values()].map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) {
      const candidate = `${name.slice(0, 13)} ${i}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  private leaveCurrent(socket: Sock, explicit = false) {
    const lobby = this.memberLobby(socket);
    if (!lobby) return;
    const pid = socket.data.playerId!;
    socket.leave(lobby.code);
    socket.data.code = undefined;
    if (explicit || lobby.phase === "waiting") {
      lobby.players.delete(pid);
      lobby.answers.delete(pid);
    } else {
      const p = lobby.players.get(pid);
      if (p) p.socketId = null;
    }
    this.afterPresenceChange(lobby);
  }

  private afterPresenceChange(lobby: Lobby) {
    if (this.connectedCount(lobby) === 0) {
      lobby.emptySince = Date.now();
      if (lobby.players.size === 0) this.destroy(lobby);
      return;
    }
    // Host-Übergabe an den am längsten anwesenden verbundenen Spieler
    if (!lobby.players.get(lobby.hostId)?.socketId) {
      const next = [...lobby.players.values()].filter((p) => p.socketId).sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (next) lobby.hostId = next.id;
    }
    if (lobby.phase === "question") {
      const everyone = [...lobby.players.values()].filter((p) => p.socketId).every((p) => lobby.answers.has(p.id));
      if (everyone && lobby.answers.size > 0) return this.resolveRound(lobby);
    }
    this.broadcast(lobby);
  }

  private startRound(lobby: Lobby) {
    lobby.round += 1;
    lobby.current = lobby.deck.next();
    lobby.answers = new Map();
    lobby.results = null;
    lobby.reveal = null;
    lobby.phase = "question";
    const ms = lobby.settings.timeLimitSec * 1000;
    lobby.endsAt = Date.now() + ms;
    if (lobby.timer) clearTimeout(lobby.timer);
    lobby.timer = setTimeout(() => this.resolveRound(lobby), ms + GRACE_MS);
    this.broadcast(lobby);
  }

  resolveRound(lobby: Lobby) {
    if (lobby.phase !== "question" || !lobby.current) return;
    if (lobby.timer) { clearTimeout(lobby.timer); lobby.timer = null; }
    const q = lobby.current;
    const entries = scoreRound(
      [...lobby.players.values()].map((p) => ({ id: p.id, name: p.name, input: lobby.answers.get(p.id) ?? "" })),
      (input) => judge(this.store, q, input),
    );
    const used = new Set<number>();
    for (const e of entries) {
      const p = lobby.players.get(e.playerId)!;
      p.score += e.total;
      if (e.winner) p.crowns += 1;
      if (e.index !== null) {
        this.store.record(q.def.id, e.index);
        used.add(e.index);
      }
    }
    lobby.results = entries.map(({ index: _i, ...rest }) => rest);
    lobby.reveal = this.store.reveal(q, used);
    lobby.phase = "reveal";
    lobby.endsAt = null;
    this.broadcast(lobby);
  }

  private connectedCount(lobby: Lobby) {
    let n = 0;
    for (const p of lobby.players.values()) if (p.socketId) n++;
    return n;
  }

  private memberLobby(socket: Sock): Lobby | undefined {
    const code = socket.data.code;
    if (!code) return undefined;
    const lobby = this.lobbies.get(code);
    if (!lobby || !lobby.players.has(socket.data.playerId!)) return undefined;
    return lobby;
  }

  private hostLobby(socket: Sock): Lobby | undefined {
    const lobby = this.memberLobby(socket);
    if (!lobby || lobby.hostId !== socket.data.playerId) return undefined;
    return lobby;
  }

  private view(lobby: Lobby): LobbyView {
    const players = [...lobby.players.values()]
      .sort((a, b) => b.score - a.score || b.crowns - a.crowns || a.joinedAt - b.joinedAt)
      .map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        crowns: p.crowns,
        connected: !!p.socketId,
        isHost: p.id === lobby.hostId,
        answered: lobby.answers.has(p.id),
      }));
    return {
      code: lobby.code,
      phase: lobby.phase,
      settings: lobby.settings,
      players,
      round: lobby.round,
      question: lobby.current && lobby.phase !== "waiting" ? viewOf(lobby.current) : null,
      endsAt: lobby.endsAt,
      serverNow: Date.now(),
      results: lobby.results,
      reveal: lobby.reveal,
      categories: CATEGORIES,
    };
  }

  private broadcast(lobby: Lobby) {
    this.io.to(lobby.code).emit("lobby:state", this.view(lobby));
  }

  private destroy(lobby: Lobby) {
    if (lobby.timer) clearTimeout(lobby.timer);
    this.lobbies.delete(lobby.code);
  }

  private gc() {
    const now = Date.now();
    for (const lobby of this.lobbies.values()) {
      if (lobby.emptySince && now - lobby.emptySince > EMPTY_TTL_MS) this.destroy(lobby);
    }
  }
}

// ---------- reine Wertungslogik (testbar) ----------

export interface ScoredEntry extends RoundResultEntry {
  index: number | null;
}

const EPS = 1e-9;

/**
 * Wertet eine Lobby-Runde:
 * - Gleiche Antworten in der Lobby löschen sich gegenseitig aus (0 P).
 * - Die seltenste einzigartige korrekte Antwort gewinnt die Runde (+Bonus, Krone).
 */
export function scoreRound(
  players: { id: string; name: string; input: string }[],
  judgeFn: (input: string) => { judgement: Judgement; index: number | null },
): ScoredEntry[] {
  const judged = players.map((p) => ({ p, ...judgeFn(p.input) }));
  const counts = new Map<number, number>();
  for (const j of judged) if (j.index !== null) counts.set(j.index, (counts.get(j.index) ?? 0) + 1);

  const entries: ScoredEntry[] = judged.map((j) => {
    const duplicate = j.index !== null && (counts.get(j.index) ?? 0) > 1;
    const judgement = duplicate ? { ...j.judgement, points: 0 } : j.judgement;
    return {
      playerId: j.p.id,
      name: j.p.name,
      judgement,
      duplicate,
      winner: false,
      bonus: 0,
      total: judgement.points,
      index: j.index,
    };
  });

  const eligible = entries.filter((e) => e.judgement.correct && !e.duplicate);
  if (eligible.length > 0) {
    const min = Math.min(...eligible.map((e) => e.judgement.share!));
    for (const e of eligible) {
      if (e.judgement.share! <= min + EPS) {
        e.winner = true;
        e.bonus = WIN_BONUS;
        e.total += WIN_BONUS;
      }
    }
  }

  const rank = (e: ScoredEntry) => (e.winner ? 0 : e.judgement.correct && !e.duplicate ? 1 : e.duplicate ? 2 : 3);
  entries.sort((a, b) => rank(a) - rank(b) || (a.judgement.share ?? 1) - (b.judgement.share ?? 1));
  return entries;
}
