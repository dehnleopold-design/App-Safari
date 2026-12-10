import { motion, AnimatePresence } from "framer-motion";
import { Heart } from "lucide-react";
import { useEffect, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Tier } from "../../shared/types";
import { cx, TIER_STYLE } from "../lib/util";

export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden noise">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#151a3d_0%,#05060f_60%)]" />
      <div className="absolute -left-[20%] -top-[25%] h-[70vmax] w-[70vmax] rounded-full bg-[radial-gradient(circle,rgb(99_102_241/0.22),transparent_60%)] blur-3xl animate-float" />
      <div className="absolute -right-[25%] top-[10%] h-[60vmax] w-[60vmax] rounded-full bg-[radial-gradient(circle,rgb(45_212_191/0.12),transparent_60%)] blur-3xl animate-float-slow" />
      <div className="absolute bottom-[-30%] left-[20%] h-[60vmax] w-[60vmax] rounded-full bg-[radial-gradient(circle,rgb(251_191_36/0.08),transparent_60%)] blur-3xl animate-float" />
      <Stars />
    </div>
  );
}

function Stars() {
  const stars = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        x: (i * 137.508) % 100,
        y: (i * 61.8 + (i % 7) * 13) % 100,
        r: i % 9 === 0 ? 1.6 : i % 3 === 0 ? 1.1 : 0.7,
        o: 0.15 + ((i * 7) % 10) / 22,
      })),
    [],
  );
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
      {stars.map((s, i) => (
        <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="white" opacity={s.o} />
      ))}
    </svg>
  );
}

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="flex items-center gap-3 select-none">
      <svg viewBox="0 0 40 40" className={big ? "h-12 w-12" : "h-8 w-8"} aria-hidden>
        <defs>
          <radialGradient id="lg" cx="45%" cy="40%" r="60%">
            <stop offset="0" stopColor="#fff2c8" />
            <stop offset=".55" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#b45309" />
          </radialGradient>
        </defs>
        {[
          [7, 11], [14, 7], [11, 17], [5, 23], [13, 26], [19, 15],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.2" fill="#3b4277" />
        ))}
        <circle cx="29" cy="27" r="7" fill="url(#lg)" />
        <circle cx="29" cy="27" r="10.5" fill="none" stroke="#fbbf24" strokeOpacity=".25" />
      </svg>
      <span
        className={cx(
          "font-display font-bold tracking-tight",
          big ? "text-4xl sm:text-5xl" : "text-xl",
        )}
      >
        Outlier
      </span>
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "glass";
  size?: "md" | "lg";
};

export function Button({ variant = "primary", size = "md", className, children, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cx(
        "group relative inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-all duration-200",
        "disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]",
        size === "lg" ? "h-14 px-7 text-base" : "h-11 px-5 text-sm",
        variant === "primary" &&
          "bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500 text-ink-950 shadow-[0_10px_40px_-10px_rgb(251_191_36/0.7),inset_0_1px_0_rgb(255_255_255/0.6)] hover:brightness-110",
        variant === "glass" && "glass text-slate-100 hover:bg-white/10",
        variant === "ghost" && "text-slate-300 hover:bg-white/5 hover:text-white",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("glass rounded-3xl", className)}>{children}</div>;
}

export function TierBadge({ tier, className }: { tier: Tier; className?: string }) {
  const s = TIER_STYLE[tier];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ring-1",
        s.text,
        s.ring,
        s.bg,
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

export function Hearts({ lives, max = 3 }: { lives: number; max?: number }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${lives} von ${max} Leben`}>
      {Array.from({ length: max }, (_, i) => (
        <motion.span
          key={i}
          animate={{ scale: i < lives ? 1 : 0.8, opacity: i < lives ? 1 : 0.25 }}
          transition={{ type: "spring", stiffness: 400, damping: 18 }}
        >
          <Heart
            className={cx("h-5 w-5", i < lives ? "fill-rose-400 text-rose-400" : "text-slate-500")}
            strokeWidth={2}
          />
        </motion.span>
      ))}
    </div>
  );
}

/** Kreis-Timer; rechnet mit Server-Zeitversatz. */
export function TimerRing({ endsAt, totalMs, offset, size = 64 }: { endsAt: number; totalMs: number; offset: number; size?: number }) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setNow(Date.now() + offset);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [offset]);
  const remaining = Math.max(0, endsAt - now);
  const frac = Math.min(1, remaining / totalMs);
  const secs = Math.ceil(remaining / 1000);
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const urgent = secs <= 5;
  return (
    <div className="relative" style={{ width: size, height: size }} role="timer" aria-label={`${secs} Sekunden übrig`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.08)" strokeWidth="4" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? "#fb7185" : "#fbbf24"}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
        />
      </svg>
      <span
        className={cx(
          "absolute inset-0 grid place-items-center font-display text-lg font-bold tabular",
          urgent ? "text-rose-300" : "text-white",
        )}
      >
        {secs}
      </span>
    </div>
  );
}

/** Partikel-Burst für Outlier-Treffer. */
export function Burst({ color = "#fbbf24", count = 28 }: { color?: string; count?: number }) {
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 90 + Math.random() * 110;
        return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, s: 3 + Math.random() * 5, d: Math.random() * 0.15 };
      }),
    [count],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: p.s, height: p.s, background: color, boxShadow: `0 0 12px ${color}` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.3 }}
          transition={{ duration: 1.1, delay: p.d, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </div>
  );
}

export function ShareBar({ share, tier }: { share: number; tier: Tier }) {
  // log-Skala, damit kleine Anteile sichtbar sind
  const w = Math.max(3, Math.min(100, (Math.log10(share * 100 + 1) / Math.log10(101)) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/6">
      <motion.div
        className="h-full rounded-full"
        style={{ background: TIER_STYLE[tier].color }}
        initial={{ width: 0 }}
        animate={{ width: `${w}%` }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [message, onClose]);
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="glass fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-5 py-3 text-sm text-slate-100"
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const pageTransition = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const },
};
