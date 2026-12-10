import { motion } from "framer-motion";
import { Infinity as InfinityIcon, Loader2, Trophy, Users } from "lucide-react";
import { useState } from "react";
import { TIER_META } from "../../shared/types";
import { Button, Card, Logo, pageTransition } from "../components/ui";
import { createLobby } from "../lib/socket";
import { cx, getHighscore, getName, getPlayerId, setName, TIER_ORDER, TIER_STYLE } from "../lib/util";

export function Home({ navigate, notify }: { navigate: (path: string) => void; notify: (m: string) => void }) {
  const [name, setNameState] = useState(getName());
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const highscore = getHighscore();

  const ensureName = () => {
    const n = name.trim();
    if (!n) {
      notify("Bitte gib zuerst deinen Namen ein.");
      document.getElementById("name-input")?.focus();
      return null;
    }
    setName(n);
    return n;
  };

  const create = async () => {
    const n = ensureName();
    if (!n) return;
    setBusy(true);
    const res = await createLobby(n, getPlayerId());
    setBusy(false);
    if (res.ok) navigate(`/lobby/${res.code}`);
    else notify(res.error);
  };

  const join = () => {
    const n = ensureName();
    if (!n) return;
    const c = code.trim().toUpperCase();
    if (c.length !== 5) return notify("Der Lobby-Code hat 5 Zeichen.");
    navigate(`/lobby/${c}`);
  };

  return (
    <motion.main {...pageTransition} className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 pb-16 pt-10 sm:pt-16">
      <header className="flex items-center justify-between">
        <Logo />
        {highscore > 0 && (
          <div className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm">
            <Trophy className="h-4 w-4 text-tier-outlier" />
            <span className="text-slate-400">Highscore</span>
            <span className="font-semibold tabular">{highscore}</span>
          </div>
        )}
      </header>

      <section className="mt-16 sm:mt-24">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="mb-5 text-sm font-medium uppercase tracking-[0.22em] text-amber-200/80"
        >
          Das Trivia-Spiel für Querdenker
        </motion.p>
        <h1 className="font-display text-5xl font-bold leading-[0.95] tracking-tight text-balance sm:text-7xl">
          Richtig ist nicht genug.
          <br />
          <span className="text-gradient-gold">Sei die seltene Antwort.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-slate-300 text-pretty">
          Jede Frage hat Dutzende richtige Antworten. Punkte gibt es dafür, wie wenige andere
          Spieler auf dieselbe Antwort kommen.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {TIER_ORDER.map((t, i) => (
            <motion.div
              key={t}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.07 }}
              className={cx("flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm ring-1", TIER_STYLE[t].bg, TIER_STYLE[t].ring)}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: TIER_STYLE[t].color, boxShadow: TIER_STYLE[t].glow }} />
              <span className={cx("font-semibold", TIER_STYLE[t].text)}>{TIER_STYLE[t].label}</span>
              <span className="text-slate-400 tabular">{TIER_META[t].points} P</span>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-5 md:grid-cols-2">
        <Card className="relative overflow-hidden p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />
          <div className="relative flex h-full flex-col">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-300/30">
              <InfinityIcon className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold">Endlos</h2>
            <p className="mt-2 text-slate-400">
              Frage um Frage, ohne Tageslimit. Drei Leben – jede falsche Antwort kostet eins.
            </p>
            <div className="mt-auto pt-7">
              <Button size="lg" className="w-full" onClick={() => navigate("/solo")}>
                Endlos spielen
              </Button>
            </div>
          </div>
        </Card>

        <Card className="relative overflow-hidden p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-400/15 blur-3xl" />
          <div className="relative">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-400/15 text-violet-300 ring-1 ring-violet-300/30">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold">Gruppe</h2>
            <p className="mt-2 text-slate-400">
              Lobby per Code. Die seltenste Antwort gewinnt die Runde – doppelte Antworten löschen sich aus.
            </p>

            <label htmlFor="name-input" className="mt-6 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Dein Name
            </label>
            <input
              id="name-input"
              value={name}
              onChange={(e) => setNameState(e.target.value)}
              maxLength={16}
              placeholder="z. B. Mia"
              className="mt-2 h-12 w-full rounded-2xl bg-white/5 px-4 text-white ring-1 ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-300/60"
            />

            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
                onKeyDown={(e) => e.key === "Enter" && join()}
                placeholder="CODE"
                aria-label="Lobby-Code"
                className="h-12 min-w-0 rounded-2xl bg-white/5 px-4 font-display text-lg font-semibold tracking-[0.3em] text-white ring-1 ring-white/10 placeholder:text-slate-600 placeholder:tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-violet-300/60"
              />
              <Button variant="glass" className="h-12" onClick={join}>
                Beitreten
              </Button>
            </div>
            <div className="my-4 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-white/10" />
              oder
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <Button size="lg" variant="glass" className="w-full" onClick={create} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Neue Lobby erstellen"}
            </Button>
          </div>
        </Card>
      </section>

      <footer className="mt-16 text-center text-xs text-slate-500">
        Seltenheit = Anteil aller Spieler mit derselben richtigen Antwort. Am Anfang geschätzt, danach live gelernt.
      </footer>
    </motion.main>
  );
}
