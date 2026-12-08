// ** Third-Party Imports
import { describe, expect, it } from "vitest";

// ** Custom Components, Hooks, Utils, etc.
import { parseMusicLink } from "@/lib/music-links";

describe("parseMusicLink", () => {
  it("embeds private SoundCloud links w/ their secret token", () => {
    const r = parseMusicLink("https://soundcloud.com/sgawd/ginger/s-AbC123");
    expect(r?.provider).toBe("SoundCloud");
    expect(r?.embedUrl).toContain(
      encodeURIComponent("https://soundcloud.com/sgawd/ginger/s-AbC123")
    );
  });

  it("embeds unlisted YouTube, Spotify & Drive", () => {
    expect(parseMusicLink("https://youtu.be/dQw4w9WgXcQ")?.embedUrl).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
    );
    expect(
      parseMusicLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3")
        ?.embedUrl
    ).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(
      parseMusicLink(
        "https://open.spotify.com/intl-de/album/4aawyAB9vmqN3uQ7FjRGTy?si=x"
      )?.embedUrl
    ).toBe("https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy");
    expect(
      parseMusicLink("https://drive.google.com/file/d/1aB-c_D/view?usp=sharing")
        ?.embedUrl
    ).toBe("https://drive.google.com/file/d/1aB-c_D/preview");
  });

  it("names services it can't embed & opens them in a tab", () => {
    expect(
      parseMusicLink("https://www.dropbox.com/scl/fi/abc/ginger.wav?dl=0")
    ).toMatchObject({ provider: "Dropbox", embedUrl: null });
    expect(parseMusicLink("https://sgawd.bandcamp.com/album/x")).toMatchObject({
      provider: "Bandcamp",
    });
    expect(parseMusicLink("https://example.org/ginger")).toMatchObject({
      provider: "example.org",
      embedUrl: null,
    });
  });

  it("refuses anything that isn't a plain https link", () => {
    expect(parseMusicLink("http://soundcloud.com/x")).toBeNull();
    expect(parseMusicLink("javascript:alert(1)")).toBeNull();
    expect(parseMusicLink("soundcloud.com/x")).toBeNull();
    expect(parseMusicLink("https://user:pw@example.org/x")).toBeNull();
    expect(parseMusicLink("https://localhost/x")).toBeNull();
  });

  it("doesn't mistake lookalike hosts", () => {
    expect(parseMusicLink("https://notsoundcloud.com/x")?.provider).toBe(
      "notsoundcloud.com"
    );
  });
});
