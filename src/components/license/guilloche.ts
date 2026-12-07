/**
 * Guilloche: the fine looping linework on banknotes and passports.
 * Every license gets its own rosette, seeded from its number, so no two cards
 * share a pattern. Pure function: used by the card and the share image.
 */

const mulberry32 = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const seedFrom = (value: string | number) => {
  const s = String(value);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Hypotrochoid rosette as SVG path data, centred at (cx, cy). */
export function rosettePath(
  seed: number,
  cx: number,
  cy: number,
  radius: number
) {
  const rand = mulberry32(seed);
  const R = 5 + Math.floor(rand() * 5);
  const r = 2 + Math.floor(rand() * 3);
  const d = 1.5 + rand() * 2.5;
  const scale = radius / (R - r + d);
  const steps = 720;
  const turns = r * 2;
  let path = "";

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * turns;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    path += `${i === 0 ? "M" : "L"}${(cx + x * scale).toFixed(1)} ${(cy + y * scale).toFixed(1)}`;
  }
  return path;
}

/** A full guilloche field: a few nested rosettes plus wave lines. */
export function guillocheSvg({
  seed,
  width,
  height,
  color,
  opacity = 0.35,
}: {
  seed: number;
  width: number;
  height: number;
  color: string;
  opacity?: number;
}) {
  const rand = mulberry32(seed);
  const cx = width * (0.55 + rand() * 0.3);
  const cy = height * (0.35 + rand() * 0.3);
  const rings = [0.95, 0.7, 0.48].map((k, i) =>
    rosettePath(seed + i * 97, cx, cy, Math.max(width, height) * 0.42 * k)
  );

  const waves: string[] = [];
  const amp = 4 + rand() * 6;
  const freq = 0.02 + rand() * 0.02;
  for (let row = 0; row < 18; row++) {
    const y0 = (height / 18) * row + 6;
    let p = `M0 ${y0.toFixed(1)}`;
    for (let x = 0; x <= width; x += 8) {
      p += `L${x} ${(y0 + Math.sin(x * freq + row * 0.6) * amp).toFixed(1)}`;
    }
    waves.push(p);
  }

  const stroke = `stroke="${color}" fill="none" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><g opacity="${opacity}">${waves
    .map((w) => `<path d="${w}" ${stroke} stroke-width="0.5" opacity="0.6"/>`)
    .join(
      ""
    )}${rings.map((r) => `<path d="${r}" ${stroke} stroke-width="0.6"/>`).join("")}</g></svg>`;
}

export const svgDataUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
