import { motion } from "framer-motion";
import { ArrowRight, Check, Gem, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AnswerShare, Judgement, QuestionView, RevealInfo } from "../../shared/types";
import { cx, formatShare, TIER_STYLE } from "../lib/util";
import { Burst, Card, ShareBar, TierBadge } from "./ui";

export function QuestionHeader({ question, label }: { question: QuestionView; label: string }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
        <span className="rounded-full bg-white/5 px-3 py-1 ring-1 ring-white/10">{question.category}</span>
        <span>{label}</span>
        <span className="text-slate-500">· {question.answerCount} mögliche Antworten</span>
      </div>
      <motion.h1
        key={question.id + label}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl"
      >
        {question.prompt}
      </motion.h1>
    </div>
  );
}

export function AnswerInput({
  onSubmit,
  disabled,
  placeholder = "Deine seltenste Antwort …",
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || disabled) return;
        onSubmit(value.trim());
      }}
      className="glass group relative flex items-center rounded-3xl p-2 focus-within:ring-2 focus-within:ring-amber-300/50"
    >
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        maxLength={80}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="send"
        aria-label="Antwort"
        placeholder={placeholder}
        className="h-14 min-w-0 flex-1 bg-transparent px-4 font-display text-xl text-white placeholder:text-slate-500 focus:outline-none sm:text-2xl"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        aria-label="Antwort abschicken"
        className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-amber-200 to-amber-500 text-ink-950 transition hover:brightness-110 disabled:opacity-30"
      >
        <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
      </button>
    </form>
  );
}

export function JudgementHero({ judgement, extra }: { judgement: Judgement; extra?: React.ReactNode }) {
  if (!judgement.correct || !judgement.tier) {
    return (
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30">
            <X className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-2xl font-semibold">
              {judgement.input ? "Nicht gültig" : "Zeit abgelaufen"}
            </p>
            {judgement.input && (
              <p className="mt-1 text-slate-400">
                „{judgement.input}“ steht nicht auf unserer Liste.
              </p>
            )}
            {extra}
          </div>
        </div>
      </Card>
    );
  }
  const s = TIER_STYLE[judgement.tier];
  return (
    <motion.div
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="relative"
    >
      {judgement.tier === "outlier" && <Burst />}
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl"
          style={{ background: s.color, opacity: 0.18 }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Check className="h-5 w-5 text-emerald-300" strokeWidth={3} />
              <TierBadge tier={judgement.tier} />
            </div>
            <p className="font-display text-4xl font-bold tracking-tight sm:text-5xl" style={{ color: s.color, textShadow: s.glow }}>
              {judgement.matched}
            </p>
            <p className="text-slate-300">
              Nur <span className="font-semibold text-white tabular">{formatShare(judgement.share!)}</span> der Spieler
              nennen diese Antwort.
            </p>
            {extra}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Punkte</p>
            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="font-display text-5xl font-bold tabular"
            >
              +{judgement.points}
            </motion.p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

export function RevealLists({ reveal }: { reveal: RevealInfo }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card className="p-5">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Am häufigsten genannt</p>
        <ShareList items={reveal.topAnswers} />
      </Card>
      <Card className="p-5">
        <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
          <Gem className="h-3.5 w-3.5 text-tier-outlier" /> Verborgene Schätze
        </p>
        <ShareList items={reveal.hiddenGems} />
      </Card>
    </div>
  );
}

function ShareList({ items }: { items: AnswerShare[] }) {
  return (
    <ul className="space-y-3">
      {items.map((a, i) => (
        <motion.li
          key={a.answer}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 + i * 0.06 }}
          className="space-y-1.5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className={cx("truncate font-medium", TIER_STYLE[a.tier].text)}>{a.answer}</span>
            <span className="shrink-0 text-sm text-slate-400 tabular">{formatShare(a.share)}</span>
          </div>
          <ShareBar share={a.share} tier={a.tier} />
        </motion.li>
      ))}
    </ul>
  );
}
