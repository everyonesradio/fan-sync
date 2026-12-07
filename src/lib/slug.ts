export const slugify = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "artist";

/** "fan #1,204" */
export const formatLicenseNumber = (n: number | null | undefined) =>
  n == null ? "—" : `#${n.toLocaleString("en-US")}`;

/** Zero-padded serial for the card: № 001204 */
export const formatSerial = (n: number | null | undefined) =>
  n == null ? "PENDING" : String(n).padStart(6, "0");

export const formatFollowers = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`
      : String(n);
