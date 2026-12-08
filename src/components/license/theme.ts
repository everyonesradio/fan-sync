// ** React/Next.js Imports
import type { CSSProperties } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, type CardTheme } from "@/lib/color";

export const cardVars = (theme?: CardTheme | null): CSSProperties =>
  ({
    "--card-accent": (theme ?? HOUSE_THEME).accent,
    "--card-ink": (theme ?? HOUSE_THEME).ink,
    "--card-paper": (theme ?? HOUSE_THEME).paper,
    "--card-glow": (theme ?? HOUSE_THEME).glow,
    "--card-on-accent":
      (theme ?? HOUSE_THEME).onAccent ?? (theme ?? HOUSE_THEME).ink,
    "--card-band": (theme ?? HOUSE_THEME).band ?? (theme ?? HOUSE_THEME).paper,
  }) as CSSProperties;
