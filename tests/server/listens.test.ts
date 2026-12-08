/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { appRouter } from "@/server/api/context";
import { mockIdentity } from "@/server/auth/identity";
import { hashToken } from "@/server/security/tokens";
import {
  linkKey,
  linkState,
  parseLinkKey,
  recordProgress,
  startPlay,
  summarizeLog,
} from "@/server/services/listens";

vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));
vi.mock("@vercel/blob", () => ({
  issueSignedToken: vi.fn(async () => ({
    delegationToken: "d",
    clientSigningToken: "c",
    validUntil: Date.now() + 1,
  })),
  presignUrl: vi.fn(async (_t: unknown, o: { pathname: string }) => ({
    presignedUrl: `https://store.private.blob.vercel-storage.com/${o.pathname}?sig=x`,
  })),
  head: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@/server/services/email", () => ({
  EmailService: { sendElement: vi.fn().mockResolvedValue([{}]) },
}));
vi.mock("@/env", async (orig) => {
  const real = (await orig()) as { env: Record<string, unknown> };
  return {
    env: { ...real.env, PRIVATE_BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_test" },
  };
});

const ids = {
  link: "1".repeat(24),
  listen: "2".repeat(24),
  track: "3".repeat(24),
  artist: "a".repeat(24),
};

const link = (over: Record<string, unknown> = {}) => ({
  id: ids.link,
  listenId: ids.listen,
  artistId: ids.artist,
  contactId: null,
  fanId: null as string | null,
  label: "Ada at The FADER",
  expiresAt: null as Date | null,
  playLimit: null as number | null,
  plays: 0,
  revokedAt: null as Date | null,
  firstOpenedAt: null,
  lastOpenedAt: null,
  emailedAt: null,
  createdAt: new Date(),
  ...over,
});

const track = {
  id: ids.track,
  listenId: ids.listen,
  title: "Ginger (final)",
  kind: "upload",
  url: null,
  provider: null,
  embedUrl: null,
  pathname: `listens/${ids.listen}/ginger-abc.mp3`,
  contentType: "audio/mpeg",
  size: 1000,
  durationSec: 200,
  position: 0,
  createdAt: new Date(),
};

describe("link keys & state", () => {
  it("signs link ids and rejects tampering", () => {
    const k = linkKey(ids.link);
    expect(parseLinkKey(k)).toBe(ids.link);
    expect(
      parseLinkKey(k.replace(/.$/, (c) => (c === "a" ? "b" : "a")))
    ).toBeNull();
    expect(parseLinkKey(`${"9".repeat(24)}.${k.split(".")[1]}`)).toBeNull();
    expect(parseLinkKey("nope")).toBeNull();
  });

  it("stops at expiry, revoke and the play limit", () => {
    const now = new Date("2027-01-10T00:00:00Z");
    expect(linkState(link(), now)).toBe("ok");
    expect(linkState(link({ expiresAt: new Date("2027-01-09") }), now)).toBe(
      "expired"
    );
    expect(linkState(link({ revokedAt: new Date() }), now)).toBe("revoked");
    expect(linkState(link({ playLimit: 3, plays: 3 }), now)).toBe("used_up");
    expect(linkState(link({ playLimit: 3, plays: 2 }), now)).toBe("ok");
  });
});

describe("plays & progress", () => {
  const db = () => ({
    listenLink: { updateMany: vi.fn(async () => ({ count: 1 })) },
    listenPlay: {
      create: vi.fn(async () => ({ id: "p".repeat(24) })),
      findFirst: vi.fn(async () => ({
        id: "p".repeat(24),
        trackId: ids.track,
        furthestSec: 40,
        durationSec: 200,
      })),
      update: vi.fn(),
    },
    listenTrack: { updateMany: vi.fn() },
    fanEvent: { findFirst: vi.fn(async () => null), create: vi.fn() },
  });

  it("spends a play atomically and returns a short-lived private URL", async () => {
    const d = db();
    const r = await startPlay(
      d as never,
      link({ playLimit: 2, plays: 1 }) as never,
      track as never
    );
    expect(r).toMatchObject({
      ok: true,
      url: expect.stringContaining("private.blob"),
    });
    expect(d.listenLink.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ plays: 1 }) })
    );
    d.listenLink.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(
      await startPlay(d as never, link() as never, track as never)
    ).toEqual({ ok: false, state: "used_up" });
    expect(
      await startPlay(
        d as never,
        link({ revokedAt: new Date() }) as never,
        track as never
      )
    ).toEqual({ ok: false, state: "revoked" });
  });

  it("only moves progress forward, and gives fans history once they've really listened", async () => {
    const d = db();
    await recordProgress(d as never, link() as never, "p".repeat(24), 10, 200, {
      title: "Ginger",
    });
    expect(d.listenPlay.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ furthestSec: 40 }),
      })
    );
    expect(d.fanEvent.create).not.toHaveBeenCalled(); // industry link
    await recordProgress(
      d as never,
      link({ fanId: "f".repeat(24) }) as never,
      "p".repeat(24),
      45,
      200,
      { title: "Ginger" }
    );
    expect(d.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: "listen",
        label: "Heard Ginger early",
        refId: ids.listen,
      }),
    });
  });

  it("summarizes the log per track", () => {
    const s = summarizeLog(
      [track],
      [
        {
          trackId: ids.track,
          furthestSec: 50,
          durationSec: 200,
          startedAt: new Date("2027-01-01"),
          lastAt: new Date("2027-01-01"),
        },
        {
          trackId: ids.track,
          furthestSec: 150,
          durationSec: 200,
          startedAt: new Date("2027-01-02"),
          lastAt: new Date("2027-01-02"),
        },
      ]
    );
    expect(s[0]).toMatchObject({
      plays: 2,
      furthestSec: 150,
      percent: 75,
      lastAt: "2027-01-02T00:00:00.000Z",
    });
  });
});

describe("link tracks", () => {
  const linkTrack = {
    ...track,
    kind: "link",
    url: "https://soundcloud.com/sgawd/ginger/s-AbC123",
    provider: "SoundCloud",
    embedUrl: "https://w.soundcloud.com/player/?url=x",
    pathname: null,
    contentType: null,
    size: null,
    durationSec: null,
  };
  const db = () => ({
    listenLink: { updateMany: vi.fn(async () => ({ count: 1 })) },
    listenPlay: { create: vi.fn(async () => ({ id: "p".repeat(24) })) },
    fanEvent: { findFirst: vi.fn(async () => null), create: vi.fn() },
  });

  it("spends a play and hands over the artist's link, no storage needed", async () => {
    const blob = (await import("@vercel/blob")) as unknown as {
      issueSignedToken: ReturnType<typeof vi.fn>;
    };
    blob.issueSignedToken.mockClear();
    const d = db();
    const r = await startPlay(
      d as never,
      link({ playLimit: 1, plays: 0 }) as never,
      linkTrack as never
    );
    expect(r).toEqual({
      ok: true,
      playId: "p".repeat(24),
      kind: "link",
      url: linkTrack.url,
      embedUrl: linkTrack.embedUrl,
    });
    expect(blob.issueSignedToken).not.toHaveBeenCalled();
    expect(d.fanEvent.create).not.toHaveBeenCalled(); // industry link
    // Used up: the URL isn't handed over again.
    expect(
      await startPlay(
        d as never,
        link({ playLimit: 1, plays: 1 }) as never,
        linkTrack as never
      )
    ).toEqual({ ok: false, state: "used_up" });
  });

  it("counts opening a link as hearing it for fans", async () => {
    const d = db();
    await startPlay(
      d as never,
      link({ fanId: "f".repeat(24) }) as never,
      linkTrack as never,
      { title: "Ginger" }
    );
    expect(d.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ label: "Heard Ginger early" }),
    });
  });
});

describe("listens router", () => {
  const artist = {
    id: ids.artist,
    slug: "sgawd",
    name: "SGaWD",
    theme: null,
    imageUrl: null,
    headerImageUrl: null,
  };
  const fan = {
    id: "f".repeat(24),
    uuid: "ABC12345678",
    artistId: ids.artist,
    username: "ada",
    editTokenHash: hashToken("correct-token-correct-token"),
  };
  let current: ReturnType<typeof link>;
  const prisma = {
    artist: { findUnique: vi.fn(async () => artist) },
    artistMember: {
      findFirst: vi.fn(async ({ where }: { where: object }) =>
        JSON.stringify(where).includes("team@sgawd.com")
          ? { id: "m", role: "owner", authUserId: "mock_team@sgawd.com" }
          : null
      ),
      updateMany: vi.fn(),
    },
    fan: { findUnique: vi.fn(async () => fan) },
    listen: {
      findFirst: vi.fn(async ({ where }: { where: { fanMode?: boolean } }) =>
        where.fanMode
          ? null
          : {
              id: ids.listen,
              artistId: ids.artist,
              title: "Ginger",
              note: null,
              tracks: [track],
            }
      ),
    },
    listenLink: {
      findUnique: vi.fn(async () => ({
        ...current,
        listen: {
          id: ids.listen,
          title: "Ginger",
          note: null,
          artist,
          tracks: [track],
        },
      })),
      updateMany: vi.fn(async () => ({ count: 1 })),
      create: vi.fn(),
    },
    listenPlay: { create: vi.fn(async () => ({ id: "p".repeat(24) })) },
    contact: {
      upsert: vi.fn(async () => ({
        id: "c".repeat(24),
        name: "Ada",
        email: "ada@fader.com",
      })),
    },
  };
  let n = 0;
  const caller = (email: string | null = null) =>
    appRouter.createCaller({
      prisma: prisma as never,
      ip: `198.19.0.${n}`,
      ipHash: `lis-${n++}`,
      country: "US",
      viewer: email ? mockIdentity(email) : null,
    });
  beforeEach(() => {
    current = link();
  });

  it("opens a valid link without exposing stream URLs, and hides tracks once expired", async () => {
    const ok = await caller().listens.open({ key: linkKey(ids.link) });
    expect(ok.state).toBe("ok");
    expect(JSON.stringify(ok)).not.toContain("blob.vercel-storage");
    expect(JSON.stringify(ok)).not.toContain(track.pathname);
    current = link({ expiresAt: new Date(Date.now() - 1000) });
    const expired = await caller().listens.open({ key: linkKey(ids.link) });
    expect(expired.state).toBe("expired");
    expect(expired.listen.tracks).toEqual([]);
    await expect(
      caller().listens.play({ key: linkKey(ids.link), trackId: ids.track })
    ).rejects.toThrow(/expired/);
  });

  it("rejects forged keys", async () => {
    await expect(
      caller().listens.open({ key: `${ids.link}.${"x".repeat(43)}` })
    ).rejects.toThrow(/isn't valid/);
  });

  it("only plays fan early listens that are open to fans", async () => {
    await expect(
      caller().listens.fanPlay({
        id: fan.uuid,
        token: "correct-token-correct-token",
        listenId: ids.listen,
        trackId: ids.track,
      })
    ).rejects.toThrow();
    await expect(
      caller().listens.fanPlay({
        id: fan.uuid,
        token: "wrong-token-wrong-token-xx",
        listenId: ids.listen,
        trackId: ids.track,
      })
    ).rejects.toThrow(/edit link/);
  });

  it("keeps a tier-only early listen from fans outside the tier", async () => {
    const extra = prisma as unknown as Record<string, unknown>;
    extra.tier = {
      findMany: vi.fn(async () => [
        {
          id: "9".repeat(24),
          name: "Front Row",
          match: "any",
          rules: [{ metric: "shows", min: 3 }],
        },
      ]),
    };
    extra.fanEvent = { findMany: vi.fn(async () => []) };
    prisma.listen.findFirst.mockResolvedValueOnce({
      id: ids.listen,
      artistId: ids.artist,
      title: "Ginger",
      note: null,
      fanMode: true,
      tierIds: ["9".repeat(24)],
      tracks: [track],
    } as never);
    await expect(
      caller().listens.fanPlay({
        id: fan.uuid,
        token: "correct-token-correct-token",
        listenId: ids.listen,
        trackId: ids.track,
      })
    ).rejects.toThrow(/another tier/);
  });

  it("only the team can make links, and never with a past expiry", async () => {
    const input = {
      artistSlug: "sgawd",
      listenId: ids.listen,
      contact: {
        name: "Ada",
        email: "ada@fader.com",
        kind: "press" as const,
        outlet: "The FADER",
      },
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
      playLimit: null,
      send: false,
    };
    await expect(caller().listens.createLink(input)).rejects.toThrow(/Sign in/);
    await expect(caller("x@y.com").listens.createLink(input)).rejects.toThrow(
      /isn't on your account/
    );
    await expect(
      caller("team@sgawd.com").listens.createLink(input)
    ).rejects.toThrow(/future/);
  });
});

describe("startPlay when storage fails", () => {
  it("doesn't spend or log a play if the stream URL can't be signed", async () => {
    const blob = (await import("@vercel/blob")) as unknown as {
      issueSignedToken: ReturnType<typeof vi.fn>;
    };
    blob.issueSignedToken.mockRejectedValueOnce(new Error("store down"));
    const d = {
      listenLink: { updateMany: vi.fn(async () => ({ count: 1 })) },
      listenPlay: { create: vi.fn() },
    };
    await expect(
      startPlay(d as never, link() as never, track as never)
    ).rejects.toThrow(/store down/);
    expect(d.listenLink.updateMany).not.toHaveBeenCalled();
    expect(d.listenPlay.create).not.toHaveBeenCalled();
  });
});
