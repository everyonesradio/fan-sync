/** Shared by the dashboard form, the release page and the server. */
export const SERVICES = [
  { key: "spotify", label: "Spotify" },
  { key: "apple", label: "Apple Music" },
  { key: "deezer", label: "Deezer" },
  { key: "tidal", label: "TIDAL" },
  { key: "bandcamp", label: "Bandcamp" },
  { key: "youtube", label: "YouTube Music" },
] as const;

export type ServiceKey = (typeof SERVICES)[number]["key"];
export const SERVICE_KEYS = SERVICES.map((s) => s.key) as [
  ServiceKey,
  ...ServiceKey[],
];
export const serviceLabel = (key: string) =>
  SERVICES.find((s) => s.key === key)?.label ?? key;

export const RELEASE_KINDS = ["single", "ep", "album"] as const;

/** Offset of `tz` from UTC at `at`, in minutes (e.g. Lagos = +60). */
export function tzOffset(at: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    n("year"),
    n("month") - 1,
    n("day"),
    n("hour"),
    n("minute"),
    n("second")
  );
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** Midnight at the start of `date` (YYYY-MM-DD) in `tz`, as a UTC instant. */
export function zonedMidnight(date: string, tz: string) {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const guess = new Date(Date.UTC(y, m - 1, d));
  // Two passes settle DST edges.
  let at = new Date(guess.getTime() - tzOffset(guess, tz) * 60_000);
  at = new Date(guess.getTime() - tzOffset(at, tz) * 60_000);
  return at;
}

/** YYYY-MM-DD of an instant in `tz`. */
export function zonedDate(at: Date, tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(at);
}

export const isOut = (releaseAt: Date | string, now = new Date()) =>
  new Date(releaseAt).getTime() <= now.getTime();
