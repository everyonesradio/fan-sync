/**
 * Icon presets for fans who'd rather not upload a photo. The PNGs in
 * public/presets are drawn from these by `npm run presets` (scripts/presets.ts).
 */
export const PHOTO_PRESETS = [
  { id: "vinyl", label: "Vinyl", ground: "#DAE100", ink: "#0B0B08" },
  { id: "cassette", label: "Cassette", ground: "#FF4D2E", ink: "#F4F3EC" },
  { id: "bolt", label: "Bolt", ground: "#16160F", ink: "#DAE100" },
  { id: "speaker", label: "Speaker", ground: "#F4F3EC", ink: "#0B0B08" },
  { id: "star", label: "Star", ground: "#2A2A22", ink: "#F4F3EC" },
  { id: "heart", label: "Heart", ground: "#0B0B08", ink: "#FF4D2E" },
] as const;

export type PhotoPresetId = (typeof PHOTO_PRESETS)[number]["id"];
export const PRESET_IDS = PHOTO_PRESETS.map((p) => p.id) as [
  PhotoPresetId,
  ...PhotoPresetId[],
];
export const DEFAULT_PRESET: PhotoPresetId = "vinyl";

export const presetUrl = (id: PhotoPresetId) => `/presets/${id}.png`;

/** The glyph for each preset, drawn on a 512 square in the preset's ink. */
export function presetSvg(id: PhotoPresetId) {
  const p = PHOTO_PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown photo preset: ${id}`);
  const { ground: g, ink: k } = p;
  const glyph: Record<PhotoPresetId, string> = {
    vinyl: `<circle cx="256" cy="256" r="176" fill="${k}"/>
      ${[150, 128, 106].map((r) => `<circle cx="256" cy="256" r="${r}" fill="none" stroke="${g}" stroke-opacity=".28" stroke-width="3"/>`).join("")}
      <circle cx="256" cy="256" r="58" fill="${g}"/><circle cx="256" cy="256" r="10" fill="${k}"/>`,
    cassette: `<rect x="80" y="140" width="352" height="232" rx="28" fill="${k}"/>
      <rect x="120" y="180" width="272" height="96" rx="48" fill="${g}"/>
      <circle cx="192" cy="228" r="30" fill="${k}"/><circle cx="320" cy="228" r="30" fill="${k}"/>
      <path d="M150 372 L180 312 H332 L362 372Z" fill="${g}" fill-opacity=".5"/>`,
    bolt: `<path d="M284 72 L136 292 H244 L220 440 L376 210 H266Z" fill="${k}"/>`,
    speaker: `<rect x="136" y="76" width="240" height="360" rx="32" fill="${k}"/>
      <circle cx="256" cy="320" r="76" fill="${g}"/><circle cx="256" cy="320" r="30" fill="${k}"/>
      <circle cx="256" cy="160" r="34" fill="${g}"/>`,
    star: `<path d="M256 76 L302 200 L436 204 L330 286 L368 416 L256 340 L144 416 L182 286 L76 204 L210 200Z" fill="${k}"/>`,
    heart: `<path d="M256 420 C120 330 76 260 76 196 C76 136 122 96 176 96 C214 96 240 118 256 148 C272 118 298 96 336 96 C390 96 436 136 436 196 C436 260 392 330 256 420Z" fill="${k}"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" fill="${g}"/>${glyph[id]}</svg>`;
}

export const isPresetUrl = (url: string | null | undefined) =>
  !!url && /^\/presets\/[a-z]+\.png$/.test(url);
