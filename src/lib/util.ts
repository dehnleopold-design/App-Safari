import type { Tier } from "../../shared/types";

export const TIER_STYLE: Record<Tier, { label: string; color: string; glow: string; text: string; ring: string; bg: string }> = {
  mainstream: {
    label: "Mainstream",
    color: "var(--color-tier-mainstream)",
    glow: "0 0 40px -6px rgb(148 163 184 / 0.45)",
    text: "text-tier-mainstream",
    ring: "ring-tier-mainstream/40",
    bg: "bg-tier-mainstream/12",
  },
  selten: {
    label: "Selten",
    color: "var(--color-tier-selten)",
    glow: "0 0 50px -6px rgb(45 212 191 / 0.55)",
    text: "text-tier-selten",
    ring: "ring-tier-selten/40",
    bg: "bg-tier-selten/12",
  },
  rar: {
    label: "Rar",
    color: "var(--color-tier-rar)",
    glow: "0 0 60px -6px rgb(167 139 250 / 0.6)",
    text: "text-tier-rar",
    ring: "ring-tier-rar/40",
    bg: "bg-tier-rar/12",
  },
  outlier: {
    label: "Outlier",
    color: "var(--color-tier-outlier)",
    glow: "0 0 80px -4px rgb(251 191 36 / 0.7)",
    text: "text-tier-outlier",
    ring: "ring-tier-outlier/50",
    bg: "bg-tier-outlier/12",
  },
};

export const TIER_ORDER: Tier[] = ["mainstream", "selten", "rar", "outlier"];

export function formatShare(share: number): string {
  const pct = share * 100;
  if (pct < 0.1) return "<0,1 %";
  if (pct < 1) return `${pct.toFixed(1).replace(".", ",")} %`;
  return `${Math.round(pct)} %`;
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function getPlayerId(): string {
  let id = localStorage.getItem("outlier:pid");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("outlier:pid", id);
  }
  return id;
}

export function getName(): string {
  return localStorage.getItem("outlier:name") ?? "";
}

export function setName(name: string) {
  localStorage.setItem("outlier:name", name);
}

export function getHighscore(): number {
  return Number(localStorage.getItem("outlier:highscore") ?? 0);
}

export function setHighscore(v: number) {
  localStorage.setItem("outlier:highscore", String(v));
}

/** Zeitversatz Server↔Client, damit Timer auf allen Geräten gleich laufen. */
export function clockOffset(serverNow: number): number {
  return serverNow - Date.now();
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error ?? "Unbekannter Fehler");
  return data as T;
}
