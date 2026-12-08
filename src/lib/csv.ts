/**
 * RFC 4180 CSV. Cells that start like a formula get a leading apostrophe, so a
 * fan who names themselves `=HYPERLINK(...)` can't run anything in Excel or
 * Sheets when the artist opens the export.
 */
export type CsvValue = string | number | boolean | Date | null | undefined;

export function csvCell(value: CsvValue) {
  let s =
    value == null
      ? ""
      : value instanceof Date
        ? value.toISOString()
        : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: CsvValue[][]) {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}
