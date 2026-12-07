/** Minimum ages. EU/UK digital consent age varies 13–16; we use 16 to be safe. */
export const MIN_AGE = 13;
export const MIN_AGE_EU = 16;

export const EU_UK_COUNTRIES = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
  "IS",
  "LI",
  "NO",
  "GB",
]);

export function ageOn(
  birth: { year: number; month: number; day: number },
  today = new Date()
) {
  let age = today.getUTCFullYear() - birth.year;
  const m = today.getUTCMonth() + 1;
  if (m < birth.month || (m === birth.month && today.getUTCDate() < birth.day))
    age--;
  return age;
}

export function minAgeFor(country?: string | null) {
  return country && EU_UK_COUNTRIES.has(country.toUpperCase())
    ? MIN_AGE_EU
    : MIN_AGE;
}

/** Parse YYYY-MM-DD (what <input type="date"> gives). Returns null when invalid. */
export function parseBirthDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  if (year < 1900) return null;
  return { year, month, day };
}

export type AgeCheck =
  | { ok: true }
  | { ok: false; reason: "invalid" | "too-young" | "future" };

export function checkAge(
  value: string,
  country?: string | null,
  today = new Date()
): AgeCheck {
  const birth = parseBirthDate(value);
  if (!birth) return { ok: false, reason: "invalid" };
  const age = ageOn(birth, today);
  if (age < 0) return { ok: false, reason: "future" };
  if (age < minAgeFor(country)) return { ok: false, reason: "too-young" };
  return { ok: true };
}
