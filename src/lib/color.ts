/** Small color helpers shared by the server (theme extraction) and the card. */

export type RGB = [number, number, number];
export type HSL = [number, number, number];

export type CardTheme = {
  accent: string;
  ink: string;
  paper: string;
  glow: string;
  /** Text on the artist band. Defaults to paper. */
  band?: string;
  /** Text on accent fills. Defaults to ink. */
  onAccent?: string;
};

/** How the card is dressed: in the artist's colors, or matte black. */
export const CARD_FINISHES = ["artist", "matte"] as const;
export type CardFinish = (typeof CARD_FINISHES)[number];

/** Matte keeps the artist's accent and glow, on near-black paper with bone ink. */
export const withFinish = (
  theme: CardTheme,
  finish?: string | null
): CardTheme =>
  finish === "matte"
    ? {
        accent: theme.accent,
        glow: theme.glow,
        ink: "#F4F3EC",
        paper: "#141411",
        band: "#F4F3EC",
        onAccent: "#141411",
      }
    : theme;

/** FanSync house theme: volt on near-black ink. Used until an artist theme exists. */
export const HOUSE_THEME: CardTheme = {
  accent: "#DAE100",
  ink: "#12130A",
  paper: "#F4F3EC",
  glow: "#E8F040",
};

export function rgbToHsl([r, g, b]: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

export function hslToHex([h, s, l]: HSL): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    Math.round(
      255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))
    );
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

export function hexToRgb(hex: string): RGB {
  const v = hex.replace("#", "");
  const n = parseInt(v.length === 3 ? v.replace(/(.)/g, "$1$1") : v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const luminance = ([r, g, b]: RGB) => {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

export function contrast(a: string, b: string) {
  const la = luminance(hexToRgb(a));
  const lb = luminance(hexToRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Pick a card theme from raw RGB pixels (e.g. a 48×48 thumbnail of the artist photo).
 * Buckets colors, prefers frequent *and* saturated ones, then derives ink and paper
 * from the winning hue so text always clears 7:1 on paper.
 */
export function themeFromPixels(
  pixels: Uint8Array | number[],
  channels = 3
): CardTheme {
  const buckets = new Map<
    number,
    { n: number; r: number; g: number; b: number }
  >();

  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n++;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  let bestScore = -1;
  let best: HSL | null = null;

  for (const { n, r, g, b } of buckets.values()) {
    const hsl = rgbToHsl([r / n, g / n, b / n]);
    const [, s, l] = hsl;
    if (l < 0.12 || l > 0.92) continue;
    const score = n * (0.15 + s * s) * (1 - Math.abs(l - 0.5));
    if (score > bestScore) {
      bestScore = score;
      best = hsl;
    }
  }

  if (!best || best[1] < 0.18) return HOUSE_THEME;

  return themeFromHue(best[0], best[1]);
}

/** Accent, ink, paper and glow from one hue, by the card material rules. */
export function themeFromHue(h: number, s: number): CardTheme {
  return {
    accent: hslToHex([h, Math.max(s, 0.55), 0.55]),
    ink: hslToHex([h, Math.min(s, 0.45), 0.1]),
    paper: hslToHex([h, Math.min(s, 0.35), 0.95]),
    glow: hslToHex([h, Math.max(s, 0.7), 0.62]),
  };
}

/**
 * A claimed artist's chosen color, normalized by the same rules as a photo
 * theme, so ink still clears 7:1 on paper whatever they pick.
 */
export function themeFromAccent(hex: string): CardTheme {
  const [h, s] = rgbToHsl(hexToRgb(hex));
  return s < 0.18 ? HOUSE_THEME : themeFromHue(h, s);
}
