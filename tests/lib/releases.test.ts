import { describe, expect, it } from "vitest";

import { isOut, tzOffset, zonedDate, zonedMidnight } from "@/lib/releases";
import { parseLookup } from "@/server/services/release-lookup";

describe("release time zones", () => {
  it("finds midnight on release day in the artist's zone", () => {
    expect(zonedMidnight("2027-03-05", "Africa/Lagos").toISOString()).toBe(
      "2027-03-04T23:00:00.000Z"
    );
    expect(zonedMidnight("2027-03-05", "UTC").toISOString()).toBe(
      "2027-03-05T00:00:00.000Z"
    );
    expect(
      zonedMidnight("2027-07-01", "America/Los_Angeles").toISOString()
    ).toBe("2027-07-01T07:00:00.000Z");
  });

  it("handles a DST change on release day", () => {
    // US clocks spring forward on 14 March 2027, after midnight.
    expect(zonedMidnight("2027-03-14", "America/New_York").toISOString()).toBe(
      "2027-03-14T05:00:00.000Z"
    );
    expect(tzOffset(new Date("2027-03-15T12:00:00Z"), "America/New_York")).toBe(
      -240
    );
  });

  it("round-trips the date and knows when it's out", () => {
    const at = zonedMidnight("2027-01-20", "Asia/Tokyo");
    expect(zonedDate(at, "Asia/Tokyo")).toBe("2027-01-20");
    expect(isOut(at, new Date(at.getTime() - 1))).toBe(false);
    expect(isOut(at, at)).toBe(true);
  });
});

describe("parseLookup", () => {
  it("reads Spotify links, URIs and UPCs", () => {
    const id = "4aawyAB9vmqN3uQ7FjRGTy";
    expect(parseLookup(`https://open.spotify.com/album/${id}?si=x`)).toEqual({
      spotifyId: id,
    });
    expect(parseLookup(`https://open.spotify.com/intl-fr/album/${id}`)).toEqual(
      { spotifyId: id }
    );
    expect(parseLookup(`spotify:album:${id}`)).toEqual({ spotifyId: id });
    expect(parseLookup("0 602445 79001 3")).toEqual({ upc: "0602445790013" });
    expect(parseLookup("https://open.spotify.com/track/abc")).toBeNull();
    expect(parseLookup("12345")).toBeNull();
  });
});
