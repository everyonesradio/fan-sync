import { describe, expect, it } from "vitest";

import { contrast, HOUSE_THEME, themeFromPixels } from "@/lib/color";
import {
  formatFollowers,
  formatLicenseNumber,
  formatSerial,
  slugify,
} from "@/lib/slug";

const fill = (rgb: [number, number, number], n = 400) =>
  Array.from({ length: n }, () => rgb).flat();

describe("themeFromPixels", () => {
  it("picks the dominant saturated hue and keeps ink readable on paper", () => {
    const theme = themeFromPixels([
      ...fill([220, 60, 30], 300),
      ...fill([20, 20, 20], 500),
    ]);
    expect(theme).not.toEqual(HOUSE_THEME);
    expect(contrast(theme.ink, theme.paper)).toBeGreaterThan(7);
  });

  it("falls back to the house theme for gray photos", () => {
    expect(themeFromPixels(fill([128, 128, 128]))).toEqual(HOUSE_THEME);
  });
});

describe("formatting", () => {
  it("slugifies artist names", () => {
    expect(slugify("SGaWD")).toBe("sgawd");
    expect(slugify("Beyoncé & Jay-Z")).toBe("beyonce-and-jay-z");
    expect(slugify("!!!")).toBe("artist");
  });

  it("formats license numbers", () => {
    expect(formatLicenseNumber(1204)).toBe("#1,204");
    expect(formatSerial(1204)).toBe("001204");
    expect(formatSerial(null)).toBe("PENDING");
    expect(formatFollowers(48_200)).toBe("48K");
  });
});
