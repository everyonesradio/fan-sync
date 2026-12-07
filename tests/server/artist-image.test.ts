import { describe, expect, it } from "vitest";

import { pickImage } from "@/server/services/artists";

const img = (width: number) => ({
  url: `https://i.scdn.co/${width}`,
  width,
  height: width,
});

describe("pickImage", () => {
  // Spotify returns 640, 320 and 160 px, largest first.
  const images = [img(640), img(320), img(160)];

  it("picks the smallest image that is big enough", () => {
    expect(pickImage(images, 600)).toBe("https://i.scdn.co/640");
    expect(pickImage(images, 160)).toBe("https://i.scdn.co/160");
    expect(pickImage(images, 200)).toBe("https://i.scdn.co/320");
  });

  it("falls back to the largest when none is big enough", () => {
    expect(pickImage([img(300), img(64)], 600)).toBe("https://i.scdn.co/300");
  });

  it("returns null when the artist has no photo", () => {
    expect(pickImage([], 600)).toBeNull();
  });
});
