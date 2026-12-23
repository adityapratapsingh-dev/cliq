import type { CSSProperties } from "react";
import type { AccentKey } from "@/types/cliq";

export interface AccentDef {
  key: AccentKey;
  label: string;
  accent: string;
  accent2: string;
  accent3: string;
  gradient: string;
  soft: string;
}

/**
 * Accent palettes.
 *
 * `violet` is the stored default key and resolves to Cliq Blue — the single brand
 * accent used for primary actions (`+ Create`, Post, Follow, Publish, links and
 * unread dots). The key keeps its historical name so saved settings still load.
 * The others remain available from Settings for personalisation.
 */
export const ACCENTS: Record<AccentKey, AccentDef> = {
  violet: {
    key: "violet",
    label: "Cliq Blue",
    accent: "#0095f6",
    accent2: "#1aa1ff",
    accent3: "#4cb5ff",
    gradient: "#0095f6",
    soft: "rgba(0, 149, 246, 0.14)",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    accent: "#0891b2",
    accent2: "#06b6d4",
    accent3: "#22d3ee",
    gradient: "#06b6d4",
    soft: "rgba(6, 182, 212, 0.14)",
  },
  rose: {
    key: "rose",
    label: "Rose",
    accent: "#e11d48",
    accent2: "#f43f5e",
    accent3: "#fb7185",
    gradient: "#f43f5e",
    soft: "rgba(244, 63, 94, 0.14)",
  },
  emerald: {
    key: "emerald",
    label: "Emerald",
    accent: "#059669",
    accent2: "#10b981",
    accent3: "#34d399",
    gradient: "#10b981",
    soft: "rgba(16, 185, 129, 0.14)",
  },
};

export const ACCENT_LIST: AccentDef[] = [
  ACCENTS.violet,
  ACCENTS.cyan,
  ACCENTS.rose,
  ACCENTS.emerald,
];

export function accentVars(key: AccentKey): CSSProperties {
  const a = ACCENTS[key] ?? ACCENTS.violet;
  return {
    "--accent": a.accent,
    "--accent-2": a.accent2,
    "--accent-3": a.accent3,
    "--accent-grad": a.gradient,
    "--accent-soft": a.soft,
  } as CSSProperties;
}
