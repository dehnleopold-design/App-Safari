import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Copy, Crown, Link2, Loader2, LogOut, RotateCcw, UserX, Users, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LobbyView, PlayerView, RoundResultEntry } from "../../shared/types";
import { AnswerInput, QuestionHeader, RevealLists } from "../components/game";
import { Burst, Button, Card, Logo, pageTransition, TierBadge, TimerRing } from "../components/ui";
import { getSocket, joinLobby } from "../lib/socket";
import { clockOffset, cx, formatShare, getName, getPlayerId, setName, TIER_STYLE } from "../lib/util";

export function Lobby({ code, navigate, notify }: { code: string; navigate: (p: string) => void; notify: (m: string) => void }) {
  const [state, setState] = useState<LobbyView | null>(null);
  const [offset, setOffset] = useState(0);
  const [needsName, setNeedsName] = useState(!getName());
  const [connected, setConnected] = useState(true);
  const [joinError, setJoinError] = useState<string | null>(null);
  const playerId = useMemo(getPlayerId, []);

  const doJoin = useCallback(async () => {
    const res = await joinLobby(code, getName(), playerId);
    if (!res.ok) setJoinError(res.error);
  }, [code, playerId]);

  useEffect(() => {
    if (needsName) return;
    const socket = getSocket();
    const onState = (s: LobbyView) => {
      setState(s);
      setOffset(clockOffset(s.serverNow));
    };
    const onError = (m: string) => {
      notify(m);
      navigate("/");
    };
    const onConnect = () => {
      setConnected(true);
      doJoin();
    };
    const onDisconnect = () => setConnected(false);
    socket.on("lobby:state", onState);
    socket.on("lobby:error", onError);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) doJoin();
    return () => {
      socket.off("lobby:state", onState);
      socket.off("lobby:error", onError);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [needsName, doJoin, notify, navigate]);

  const leave = () => {
    getSocket().emit("lobby:leave");
    navigate("/");
  };

  if (joinError) {
    return (
      <Shell onBack={() => navigate("/")}>
        <Card className="mx-auto max-w-md p-8 text-center">
          <p className="font-display text-2xl font-semibold">Lobby {code}</p>
          <p className="mt-2 text-slate-400">{joinError}</p>
          <Button className="mt-6" onClick={() => navigate("/")}>Zur Startseite</Button>
        </Card>
      </Shell>
    );
  }

  if (needsName) {
    return (
      <Shell onBack={() => navigate("/")}>
        <NamePrompt code={code} onDone={() => setNeedsName(false)} />
      </Shell>
    );
  }

  if (!state) {
    return (
      <Shell onBack={() => navigate("/")}>
        <div className="grid flex-1 place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
        </div>
      </Shell>
    );
  }

  const me = state.players.find((p) => p.id === playerId);
  const isHost = !!me?.isHost;
  const emit = getSocket().emit.bind(getSocket());

  return (
    <Shell
      onBack={leave}
      right={
        <div className="flex items-center gap-3">
          {!connected && (
            <span className="flex items-center gap-1.5 text-xs text-rose-300">
              <WifiOff className="h-4 w-4" /> Verbinde neu …
            </span>
          )}
          <span className="glass rounded-full px-3 py-1.5 font-display text-sm font-semibold tracking-[0.25em]">{state.code}</span>
        </div>
      }
    >
      <AnimatePresence mode="wait">
        {state.phase === "waiting" && (
          <motion.div key="waiting" {...pageTransition}>
            <Waiting state={state} isHost={isHost} playerId={playerId} emit={emit} />
          </motion.div>
        )}
        {state.phase === "question" && state.question && (
          <motion.div key={`q-${state.round}`} {...pageTransition}>
            <Question state={state} offset={offset} me={me} emit={emit} />
          </motion.div>
        )}
        {state.phase === "reveal" && state.results && (
          <motion.div key={`r-${state.round}`} {...pageTransition}>
            <Reveal state={state} isHost={isHost} playerId={playerId} emit={emit} />
          </motion.div>
        )}
        {state.phase === "finished" && (
          <motion.div key="finished" {...pageTransition}>
            <Finished state={state} isHost={isHost} playerId={playerId} emit={emit} onLeave={leave} />
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  );
}

type Emit = ReturnType<typeof getSocket>["emit"];

function Shell({ children, onBack, right }: { children: React.ReactNode; onBack: () => void; right?: React.ReactNode }) {
  return (
    <motion.main {...pageTransition} className="mx-auto flex min-h-dvh max-w-4xl flex-col px-5 pb-12 pt-6">
      <header className="flex items-center justify-between gap-4">
        <button onClick={onBack} className="flex items-center gap-2 rounded-xl p-1 text-slate-400 hover:text-white" aria-label="Lobby verlassen">
          <ArrowLeft className="h-5 w-5" />
          <Logo />
        </button>
        {right}
      </header>
      <div className="flex flex-1 flex-col justify-center py-10">{children}</div>
    </motion.main>
  );
}

function NamePrompt({ code, onDone }: { code: string; onDone: () => void }) {
  const [name, setNameState] = useState("");
  return (
    <Card className="mx-auto w-full max-w-md p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Einladung zur Lobby</p>
      <p className="mt-2 font-display text-4xl font-bold tracking-[0.2em]">{code}</p>
      <form
        className="mt-6 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setName(name.trim());
          onDone();
        }}
      >
        <label htmlFor="np" className="block text-sm text-slate-300">Wie heißt du?</label>
        <input
          id="np"
          autoFocus
          value={name}
          maxLength={16}
          onChange={(e) => setNameState(e.target.value)}
          className="h-12 w-full rounded-2xl bg-white/5 px-4 text-white ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-amber-300/60"
        />
        <Button type="submit" size="lg" className="w-full" disabled={!name.trim()}>
          Beitreten
        </Button>
      </form>
    </Card>
  );
}

function Waiting({ state, isHost, playerId, emit }: { state: LobbyView; isHost: boolean; playerId: string; emit: Emit }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const link = `${location.origin}/lobby/${state.code}`;
  const copy = async (what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "code" ? state.code : link);
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* Clipboard nicht verfügbar */
    }
  };
  const s = state.settings;
  const toggleCat = (c: string) => {
    const cur = new Set(s.categories);
    if (cur.has(c)) cur.delete(c); else cur.add(c);
    emit("lobby:settings", { categories: [...cur] });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-6">
        <Card className="relative overflow-hidden p-8">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
          <p className="relative text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Lobby-Code</p>
          <p className="relative mt-2 font-display text-6xl font-bold tracking-[0.18em] sm:text-7xl">{state.code}</p>
          <div className="relative mt-6 flex flex-wrap gap-2">
            <Button variant="glass" onClick={() => copy("code")}>
              {copied === "code" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Code kopieren
            </Button>
            <Button variant="glass" onClick={() => copy("link")}>
              {copied === "link" ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} Einladungslink
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Einstellungen {isHost ? "" : "· nur Host"}</p>
          <Setting label="Runden">
            {[5, 7, 10, 15].map((n) => (
              <Chip key={n} active={s.rounds === n} disabled={!isHost} onClick={() => emit("lobby:settings", { rounds: n })}>
                {n}
              </Chip>
            ))}
          </Setting>
          <Setting label="Zeit pro Frage">
            {[20, 30, 45].map((n) => (
              <Chip key={n} active={s.timeLimitSec === n} disabled={!isHost} onClick={() => emit("lobby:settings", { timeLimitSec: n })}>
                {n}s
              </Chip>
            ))}
          </Setting>
          <Setting label="Kategorien">
            <Chip active={s.categories.length === 0} disabled={!isHost} onClick={() => emit("lobby:settings", { categories: [] })}>
              Alle
            </Chip>
            {state.categories.map((c) => (
              <Chip key={c} active={s.categories.includes(c)} disabled={!isHost} onClick={() => toggleCat(c)}>
                {c}
              </Chip>
            ))}
          </Setting>
        </Card>
      </div>

      <Card className="flex flex-col p-6">
        <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
          <Users className="h-4 w-4" /> Spieler · {state.players.length}/12
        </p>
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {state.players.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/5"
              >
                <Avatar name={p.name} />
                <span className={cx("flex-1 truncate font-medium", !p.connected && "text-slate-500")}>
                  {p.name}
                  {p.id === playerId && <span className="ml-2 text-xs text-slate-500">(du)</span>}
                </span>
                {p.isHost && <Crown className="h-4 w-4 text-tier-outlier" aria-label="Host" />}
                {isHost && !p.isHost && (
                  <button
                    onClick={() => emit("lobby:kick", p.id)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-white/5 hover:text-rose-300"
                    aria-label={`${p.name} entfernen`}
                  >
                    <UserX className="h-4 w-4" />
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <div className="mt-auto pt-6">
          {isHost ? (
            <Button size="lg" className="w-full" onClick={() => emit("lobby:start")}>
              Spiel starten <ArrowRight className="h-5 w-5" />
            </Button>
          ) : (
            <p className="flex items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Warte auf den Host …
            </p>
          )}
          {isHost && state.players.length < 2 && (
            <p className="mt-3 text-center text-xs text-slate-500">Allein geht auch – mehr Spaß macht's zu zweit oder mehr.</p>
          )}
        </div>
      </Card>
    </div>
  );
}

function Setting({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 last:mb-0">
      <p className="mb-2 text-sm text-slate-300">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ active, disabled, onClick, children }: { active: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cx(
        "rounded-xl px-3.5 py-1.5 text-sm font-medium ring-1 transition",
        active ? "bg-amber-300/15 text-amber-200 ring-amber-300/40" : "bg-white/[0.03] text-slate-300 ring-white/10 hover:bg-white/[0.07]",
        disabled && "cursor-default hover:bg-white/[0.03]",
        disabled && !active && "opacity-60",
      )}
    >
      {children}
    </button>
  );
}

const AVATAR_COLORS = ["#fbbf24", "#2dd4bf", "#a78bfa", "#f472b6", "#60a5fa", "#34d399", "#fb923c", "#f87171"];

function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const color = AVATAR_COLORS[h % AVATAR_COLORS.length];
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl font-display font-bold text-ink-950"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${color}, ${color}aa)`, fontSize: size * 0.42 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Question({ state, offset, me, emit }: { state: LobbyView; offset: number; me?: PlayerView; emit: Emit }) {
  const [sent, setSent] = useState<string | null>(null);
  const answered = me?.answered || sent !== null;
  const done = state.players.filter((p) => p.answered).length;
  const active = state.players.filter((p) => p.connected).length;
  return (
    <div className="space-y-10">
      <div className="flex items-start justify-between gap-6">
        <QuestionHeader question={state.question!} label={`Runde ${state.round}/${state.settings.rounds}`} />
        <TimerRing endsAt={state.endsAt!} totalMs={state.settings.timeLimitSec * 1000} offset={offset} />
      </div>
      {!answered ? (
        <AnswerInput
          onSubmit={(t) => {
            setSent(t);
            emit("lobby:answer", t);
          }}
        />
      ) : (
        <Card className="flex items-center gap-4 p-5">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/30">
            <Check className="h-5 w-5" />
          </div>
          <div>
            <p className="font-medium">Antwort abgegeben{sent ? <>: <span className="text-white">„{sent}“</span></> : null}</p>
            <p className="text-sm text-slate-400">Warte auf die anderen …</p>
          </div>
        </Card>
      )}
      <div>
        <p className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500 tabular">
          {done}/{active} haben geantwortet
        </p>
        <div className="flex flex-wrap gap-2">
          {state.players.map((p) => (
            <motion.span
              key={p.id}
              animate={{ opacity: p.answered ? 1 : 0.45 }}
              className={cx(
                "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ring-1",
                p.answered ? "bg-emerald-400/10 ring-emerald-300/30" : "bg-white/[0.03] ring-white/10",
              )}
            >
              <Avatar name={p.name} size={22} />
              {p.name}
              {p.answered && <Check className="h-3.5 w-3.5 text-emerald-300" />}
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Reveal({ state, isHost, playerId, emit }: { state: LobbyView; isHost: boolean; playerId: string; emit: Emit }) {
  const results = state.results!;
  const winners = results.filter((r) => r.winner);
  const iWon = winners.some((w) => w.playerId === playerId);
  const last = state.round >= state.settings.rounds;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Runde {state.round}/{state.settings.rounds} · {state.question?.category}</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-balance sm:text-3xl">{state.question?.prompt}</h2>
      </div>

      <div className="relative">
        {iWon && <Burst />}
        <Card className="overflow-hidden p-2">
          <ul>
            {results.map((r, i) => (
              <ResultRow key={r.playerId} r={r} i={i} me={r.playerId === playerId} />
            ))}
          </ul>
        </Card>
      </div>

      {winners.length === 0 && (
        <p className="text-center text-slate-400">Niemand hat eine gültige, einzigartige Antwort – keine Krone diese Runde.</p>
      )}

      {state.reveal && <RevealLists reveal={state.reveal} />}

      <div className="flex items-center justify-between gap-4 pt-2">
        <MiniScoreboard players={state.players} playerId={playerId} />
        {isHost ? (
          <Button size="lg" onClick={() => emit("lobby:next")} autoFocus>
            {last ? "Endstand" : "Nächste Runde"} <ArrowRight className="h-5 w-5" />
          </Button>
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Host geht weiter …
          </p>
        )}
      </div>
    </div>
  );
}

function ResultRow({ r, i, me }: { r: RoundResultEntry; i: number; me: boolean }) {
  const j = r.judgement;
  const tier = j.tier;
  const color = tier ? TIER_STYLE[tier].color : undefined;
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
      className={cx(
        "flex items-center gap-4 rounded-2xl px-4 py-3.5",
        r.winner && "bg-amber-300/[0.07] ring-1 ring-amber-300/25",
        me && !r.winner && "bg-white/[0.03]",
      )}
    >
      <Avatar name={r.name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm text-slate-400">
          {r.name}
          {me && <span className="text-xs text-slate-500">(du)</span>}
          {r.winner && <Crown className="h-4 w-4 text-tier-outlier" />}
        </p>
        <p
          className={cx("truncate font-display text-xl font-semibold", r.duplicate && "line-through decoration-2", !j.correct && "text-slate-500")}
          style={j.correct && !r.duplicate ? { color } : undefined}
        >
          {j.correct ? j.matched : j.input ? `„${j.input}“` : "— keine Antwort —"}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {r.duplicate ? (
          <span className="rounded-full bg-rose-400/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-rose-300 ring-1 ring-rose-300/30">
            Doppelt
          </span>
        ) : tier ? (
          <TierBadge tier={tier} />
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Ungültig</span>
        )}
        <span className="text-sm tabular text-slate-300">
          {j.share !== null && <span className="mr-2 text-slate-500">{formatShare(j.share)}</span>}
          <span className="font-semibold text-white">+{r.total}</span>
        </span>
      </div>
    </motion.li>
  );
}

function MiniScoreboard({ players, playerId }: { players: PlayerView[]; playerId: string }) {
  return (
    <div className="flex min-w-0 flex-wrap gap-2">
      {players.slice(0, 5).map((p, i) => (
        <span
          key={p.id}
          className={cx("flex items-center gap-2 rounded-full bg-white/[0.04] py-1 pl-2.5 pr-3 text-sm ring-1 ring-white/10", p.id === playerId && "ring-amber-300/30")}
        >
          <span className="text-slate-500 tabular">{i + 1}.</span>
          <span className="max-w-24 truncate">{p.name}</span>
          <span className="font-semibold tabular">{p.score}</span>
        </span>
      ))}
    </div>
  );
}

function Finished({ state, isHost, playerId, emit, onLeave }: { state: LobbyView; isHost: boolean; playerId: string; emit: Emit; onLeave: () => void }) {
  const ranked = state.players;
  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean) as PlayerView[];
  const heights = ranked.length >= 2 ? ["h-28", "h-40", "h-20"] : ["h-40"];
  const iWon = ranked[0]?.id === playerId;

  return (
    <div className="space-y-10 text-center">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-amber-200/80">Endstand</p>
        <h1 className="mt-3 font-display text-5xl font-bold tracking-tight sm:text-6xl">
          <span className="text-gradient-gold">{ranked[0]?.name}</span> gewinnt
        </h1>
      </div>

      <div className="relative mx-auto flex max-w-lg items-end justify-center gap-3">
        {iWon && <Burst count={40} />}
        {podium.map((p, i) => {
          const place = ranked.indexOf(p) + 1;
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + (place === 1 ? 0.4 : place === 2 ? 0.2 : 0), type: "spring", stiffness: 200, damping: 20 }}
              className="flex w-1/3 flex-col items-center gap-3"
            >
              {place === 1 && <Crown className="h-7 w-7 text-tier-outlier drop-shadow-[0_0_14px_rgb(251_191_36/0.8)]" />}
              <Avatar name={p.name} size={place === 1 ? 56 : 44} />
              <div>
                <p className="max-w-full truncate font-semibold">{p.name}</p>
                <p className="flex items-center justify-center gap-1 text-sm text-slate-400 tabular">
                  {p.score} P · {p.crowns} <Crown className="h-3.5 w-3.5 text-tier-outlier" />
                </p>
              </div>
              <div
                className={cx(
                  "glass flex w-full items-start justify-center rounded-t-2xl pt-3 font-display text-3xl font-bold",
                  heights[podium.length === 1 ? 0 : i],
                  place === 1 && "bg-amber-300/10",
                )}
              >
                {place}
              </div>
            </motion.div>
          );
        })}
      </div>

      {ranked.length > 3 && (
        <Card className="mx-auto max-w-md p-3 text-left">
          <ul>
            {ranked.slice(3).map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl px-3 py-2">
                <span className="w-6 text-slate-500 tabular">{i + 4}.</span>
                <Avatar name={p.name} size={26} />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="font-semibold tabular">{p.score}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {isHost ? (
          <Button size="lg" onClick={() => emit("lobby:restart")}>
            <RotateCcw className="h-5 w-5" /> Nochmal spielen
          </Button>
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Der Host kann eine neue Partie starten
          </p>
        )}
        <Button size="lg" variant="glass" onClick={onLeave}>
          <LogOut className="h-5 w-5" /> Lobby verlassen
        </Button>
      </div>
    </div>
  );
}
