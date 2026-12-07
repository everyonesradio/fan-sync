import { describe, expect, it } from "vitest";

import { ageOn, checkAge, minAgeFor, parseBirthDate } from "@/lib/age";

const today = new Date(Date.UTC(2026, 11, 7));

describe("age gate", () => {
  it("counts birthdays exactly", () => {
    expect(ageOn({ year: 2013, month: 12, day: 7 }, today)).toBe(13);
    expect(ageOn({ year: 2013, month: 12, day: 8 }, today)).toBe(12);
  });

  it("blocks under 13, and under 16 in the EU and UK", () => {
    expect(checkAge("2013-12-08", null, today)).toEqual({
      ok: false,
      reason: "too-young",
    });
    expect(checkAge("2013-12-07", "US", today)).toEqual({ ok: true });
    expect(checkAge("2012-01-01", "DE", today)).toEqual({
      ok: false,
      reason: "too-young",
    });
    expect(checkAge("2010-12-07", "GB", today)).toEqual({ ok: true });
    expect(minAgeFor("fr")).toBe(16);
  });

  it("rejects impossible and future dates", () => {
    expect(parseBirthDate("2001-02-30")).toBeNull();
    expect(parseBirthDate("12/04/1998")).toBeNull();
    expect(checkAge("2030-01-01", null, today)).toEqual({
      ok: false,
      reason: "future",
    });
  });
});
