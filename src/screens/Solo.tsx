import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Loader2, RotateCcw, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SoloAnswerResult, SoloState } from "../../shared/types";
import { AnswerInput, JudgementHero, QuestionHeader, RevealLists } from "../components/game";
import { Button, Card, Hearts, Logo, pageTransition, TierBadge, TimerRing } from "../components/ui";
import { api, clockOffset, formatShare, getHighscore, setHighscore, TIER_ORDER } from "../lib/util";

type Phase =
  | { kind: "loading" }
  | { kind: "question"; state: SoloState; offset: number; sending: boolean }
  | { kind: "reveal"; state: SoloState; result: SoloAnswerResult }
  | { kind: "over"; result: SoloAnswerResult; newRecord: boolean };

export function Solo({ navigate, notify }: { navigate: (p: string) => void; notify: (m: string) => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const timeoutRef = useRef<number | null>(null);
  const sentRef = useRef(false);

  const start = useCallback(async () => {
    setPhase({ kind: "loading" });
    try {
      const state = await api<SoloState>("/api/solo/start");
      sentRef.current = false;
      setPhase({ kind: "question", state, offset: clockOffset(state.serverNow), sending: false });
    } catch (e) {
      notify((e as Error).message);
    }
  }, [notify]);

  useEffect(() => {
    start();
  }, [start]);

  const submit = useCallback(
    async (text: string) => {
      if (phase.kind !== "question" || sentRef.current) return;
      sentRef.current = true;
      setPhase({ ...phase, sending: true });
      try {
        const result = await api<SoloAnswerResult>(`/api/solo/${phase.state.sessionId}/answer`, { text });
        if (result.gameOver) {
          const best = getHighscore();
          const newRecord = result.score > best;
          if (newRecord) setHighscore(result.score);
          setPhase({ kind: "reveal", state: phase.state, result });
          // Kurz das Ergebnis der letzten Frage zeigen, dann Game Over
          timeoutRef.current = window.setTimeout(() => setPhase({ kind: "over", result, newRecord }), 2600);
        } else {
          setPhase({ kind: "reveal", state: phase.state, result });
        }
      } catch (e) {
        notify((e as Error).message);
      }
    },
    [phase, notify],
  );

  // Timeout: automatisch leer abgeben
  useEffect(() => {
    if (phase.kind !== "question") return;
    const ms = phase.state.endsAt - (Date.now() + phase.offset);
    const t = window.setTimeout(() => submit(""), Math.max(0, ms) + 200);
    return () => clearTimeout(t);
  }, [phase, submit]);

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); }, []);

  const next = useCallback(async () => {
    if (phase.kind !== "reveal" || phase.result.gameOver) return;
    try {
      const state = await api<SoloState>(`/api/solo/${phase.state.sessionId}/next`);
      sentRef.current = false;
      setPhase({ kind: "question", state, offset: clockOffset(state.serverNow), sending: false });
    } catch (e) {
      notify((e as Error).message);
    }
  }, [phase, notify]);

  useEffect(() => {
    if (phase.kind !== "reveal") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") next();
    };
    // Verzögert, damit das Enter vom Abschicken nicht sofort weiterspringt
    const t = setTimeout(() => window.addEventListener("keydown", onKey), 400);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase, next]);

  const lives = phase.kind === "question" ? phase.state.lives : phase.kind === "reveal" ? phase.result.lives : 0;
  const score = phase.kind === "question" ? phase.state.score : phase.kind === "reveal" || phase.kind === "over" ? phase.result.score : 0;

  return (
    <motion.main {...pageTransition} className="mx-auto flex min-h-dvh max-w-3xl flex-col px-5 pb-12 pt-6">
      <header className="flex items-center justify-between gap-4">
        <button onClick={() => navigate("/")} className="flex items-center gap-2 rounded-xl p-1 text-slate-400 hover:text-white" aria-label="Zurück zur Startseite">
          <ArrowLeft className="h-5 w-5" />
          <Logo />
        </button>
        {phase.kind !== "over" && phase.kind !== "loading" && (
          <div className="flex items-center gap-5">
            <Hearts lives={lives} />
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Score</p>
              <motion.p key={score} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="font-display text-xl font-bold tabular">
                {score}
              </motion.p>
            </div>
          </div>
        )}
      </header>

      <div className="flex flex-1 flex-col justify-center py-10">
        <AnimatePresence mode="wait">
          {phase.kind === "loading" && (
            <motion.div key="load" {...pageTransition} className="grid place-items-center">
              <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
            </motion.div>
          )}

          {phase.kind === "question" && (
            <motion.section key={`q-${phase.state.round}`} {...pageTransition} className="space-y-10">
              <div className="flex items-start justify-between gap-6">
                <QuestionHeader question={phase.state.question} label={`Frage ${phase.state.round}`} />
                <TimerRing endsAt={phase.state.endsAt} totalMs={phase.state.timeLimitMs} offset={phase.offset} />
              </div>
              <AnswerInput onSubmit={submit} disabled={phase.sending} />
              <p className="text-center text-sm text-slate-500">
                Tippfehler sind okay. Je ungewöhnlicher deine richtige Antwort, desto mehr Punkte.
              </p>
            </motion.section>
          )}

          {phase.kind === "reveal" && (
            <motion.section key={`r-${phase.state.round}`} {...pageTransition} className="space-y-5">
              <p className="text-sm text-slate-400">{phase.state.question.prompt}</p>
              <JudgementHero
                judgement={phase.result.judgement}
                extra={!phase.result.judgement.correct && phase.result.lives > 0 ? (
                  <p className="mt-2 text-sm text-rose-300">−1 Leben · noch {phase.result.lives}</p>
                ) : undefined}
              />
              <RevealLists reveal={phase.result.reveal} />
              {!phase.result.gameOver && (
                <div className="flex justify-end pt-2">
                  <Button size="lg" onClick={next} autoFocus>
                    Nächste Frage <ArrowRight className="h-5 w-5" />
                  </Button>
                </div>
              )}
            </motion.section>
          )}

          {phase.kind === "over" && (
            <motion.section key="over" {...pageTransition} className="space-y-6 text-center">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-rose-300/80">Keine Leben mehr</p>
              <h1 className="font-display text-6xl font-bold tracking-tight sm:text-7xl">
                <span className="text-gradient-gold tabular">{phase.result.score}</span>
              </h1>
              <p className="text-slate-400">
                Punkte in {phase.result.stats.rounds} Fragen
                {phase.newRecord && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-sm font-semibold text-amber-200 ring-1 ring-amber-300/30">
                    <Trophy className="h-3.5 w-3.5" /> Neuer Rekord
                  </span>
                )}
              </p>

              <Card className="mx-auto max-w-lg p-6 text-left">
                <div className="grid grid-cols-4 gap-3">
                  {TIER_ORDER.map((t) => (
                    <div key={t} className="flex flex-col items-center gap-2">
                      <span className="font-display text-3xl font-bold tabular">{phase.result.stats.tiers[t]}</span>
                      <TierBadge tier={t} className="!px-2 !text-[9px]" />
                    </div>
                  ))}
                </div>
                {phase.result.stats.best && (
                  <div className="mt-6 border-t border-white/10 pt-5">
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Deine seltenste Antwort</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-tier-outlier">{phase.result.stats.best.answer}</p>
                    <p className="text-sm text-slate-400">
                      {formatShare(phase.result.stats.best.share)} · {phase.result.stats.best.prompt}
                    </p>
                  </div>
                )}
              </Card>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button size="lg" onClick={start} autoFocus>
                  <RotateCcw className="h-5 w-5" /> Nochmal
                </Button>
                <Button size="lg" variant="glass" onClick={() => navigate("/")}>
                  Startseite
                </Button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </motion.main>
  );
}
