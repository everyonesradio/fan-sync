// ** Third-Party Imports
import { describe, expect, it } from "vitest";

// ** Custom Components, Hooks, Utils, etc.
import {
  emptyStats,
  perkState,
  progress,
  qualifies,
  ruleLabel,
} from "@/lib/circle";

const stats = (over: Partial<ReturnType<typeof emptyStats>> = {}) => ({
  ...emptyStats(),
  ...over,
});
const tier = {
  match: "any",
  rules: [
    { metric: "presaves", min: 3 },
    { metric: "licenseDays", min: 365 },
  ],
};

describe("qualifies", () => {
  it("lets in a fan who meets any rule (the issue's own example)", () => {
    expect(qualifies(tier, stats({ presaves: 3 }))).toBe(true);
    expect(qualifies(tier, stats({ licenseDays: 400 }))).toBe(true);
    expect(qualifies(tier, stats({ presaves: 2, licenseDays: 300 }))).toBe(
      false
    );
  });

  it("needs every rule when match is all", () => {
    const all = { ...tier, match: "all" };
    expect(qualifies(all, stats({ presaves: 3 }))).toBe(false);
    expect(qualifies(all, stats({ presaves: 3, licenseDays: 365 }))).toBe(true);
  });

  it("lets every license holder in when there are no rules", () => {
    expect(qualifies({ match: "any", rules: [] }, stats())).toBe(true);
  });
});

describe("progress & labels", () => {
  it("caps progress at the target & says a year, not 365 days", () => {
    const p = progress(tier, stats({ presaves: 5, licenseDays: 100 }));
    expect(p).toEqual([
      expect.objectContaining({ have: 3, min: 3, done: true }),
      expect.objectContaining({
        have: 100,
        done: false,
        label: "Held a license for a year",
      }),
    ]);
    expect(ruleLabel({ metric: "shows", min: 2 })).toBe("Went to 2 shows");
    expect(ruleLabel({ metric: "licenseDays", min: 730 })).toBe(
      "Held a license for 2 years"
    );
  });
});

describe("perkState", () => {
  const now = new Date("2027-03-01T12:00:00Z");
  it("is upcoming before it opens, open in the window, ended after", () => {
    const at = (iso: string) => new Date(iso);
    expect(
      perkState({ availableAt: at("2027-03-02"), endsAt: null }, now)
    ).toBe("upcoming");
    expect(perkState({ availableAt: null, endsAt: null }, now)).toBe("open");
    expect(
      perkState(
        { availableAt: at("2027-02-01"), endsAt: at("2027-03-01") },
        now
      )
    ).toBe("ended");
  });
});
