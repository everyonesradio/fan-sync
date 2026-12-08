/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { appRouter } from "@/server/api/context";
import { mockIdentity } from "@/server/auth/identity";
import { sendReleaseDayEmails, signUp } from "@/server/services/releases";

const send = vi.fn().mockResolvedValue([{}]);
vi.mock("@/server/services/email", () => ({
  EmailService: { sendElement: (...a: unknown[]): unknown => send(...a) },
}));
vi.mock("@/server/services/storage", () => ({
  isOwnPhoto: async () => false,
  deletePhoto: vi.fn(),
}));

const artist = {
  id: "a".repeat(24),
  slug: "sgawd",
  name: "SGaWD",
  claimed: true,
  theme: null,
  imageUrl: null,
  headerImageUrl: null,
};

const release = {
  id: "r".repeat(24).replace(/r/g, "b"),
  artistId: artist.id,
  slug: "ginger",
  title: "Ginger",
  kind: "single",
  coverUrl: null,
  coverPath: null,
  releaseAt: new Date("2027-03-04T23:00:00Z"),
  timezone: "Africa/Lagos",
  upc: null,
  spotifyId: null,
  links: [{ service: "spotify", url: "https://open.spotify.com/album/x" }],
  emailedAt: null as Date | null,
  artist,
};

type Signup = { id: string; email: string; notifiedAt: Date | null };

describe("release sign-ups & release-day email", () => {
  let signups: Signup[];
  const db = () =>
    ({
      fan: {
        findFirst: vi.fn(async ({ where }: { where: { email: string } }) =>
          where.email === "ada@example.com" ? { id: "f".repeat(24) } : null
        ),
      },
      fanEvent: { findFirst: vi.fn(async () => null), create: vi.fn() },
      releaseSignup: {
        findFirst: vi.fn(
          async ({ where }: { where: { email: string } }) =>
            signups.find((s) => s.email === where.email) ?? null
        ),
        create: vi.fn(async ({ data }: { data: { email: string } }) => {
          signups.push({
            id: `s${signups.length}`,
            email: data.email,
            notifiedAt: null,
          });
        }),
        findMany: vi.fn(async () => signups.filter((s) => !s.notifiedAt)),
        updateMany: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Partial<Signup>;
          }) => {
            const s = signups.find((x) => x.id === where.id && !x.notifiedAt);
            if (s) Object.assign(s, data);
            return { count: s ? 1 : 0 };
          }
        ),
      },
      release: {
        findMany: vi.fn(async () => (release.emailedAt ? [] : [release])),
        update: vi.fn(async ({ data }: { data: { emailedAt: Date } }) => {
          release.emailedAt = data.emailedAt;
        }),
      },
    }) as never;

  beforeEach(() => {
    signups = [];
    release.emailedAt = null;
    send.mockClear();
  });

  it("adds a sign-up once and puts it in a licensed fan's history", async () => {
    const d = db() as unknown as {
      fanEvent: { create: ReturnType<typeof vi.fn> };
    };
    expect(
      await signUp(d as never, release as never, "ada@example.com")
    ).toEqual({
      hasLicense: true,
    });
    await signUp(d as never, release as never, "ada@example.com");
    expect(signups).toHaveLength(1);
    expect(d.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ type: "presave", refId: release.id }),
    });
    expect(
      await signUp(d as never, release as never, "new@example.com")
    ).toEqual({ hasLicense: false });
  });

  it("emails each sign-up once, with one-click unsubscribe, even if run twice", async () => {
    const d = db();
    await signUp(d, release as never, "ada@example.com");
    await signUp(d, release as never, "bo@example.com");
    const first = await sendReleaseDayEmails(
      d,
      new Date("2027-03-05T00:05:00Z")
    );
    expect(first.sent).toBe(2);
    expect(release.emailedAt).not.toBeNull();
    const second = await sendReleaseDayEmails(
      d,
      new Date("2027-03-05T01:05:00Z")
    );
    expect(second.sent).toBe(0);
    expect(send).toHaveBeenCalledTimes(2);
    const opts = send.mock.calls[0][1] as {
      headers: Record<string, string>;
    };
    expect(opts.headers["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click"
    );
  });
});

describe("releases router", () => {
  const prisma = {
    artist: { findUnique: vi.fn(async () => artist) },
    artistMember: {
      findFirst: vi.fn(async ({ where }: { where: object }) =>
        JSON.stringify(where).includes("team@sgawd.com")
          ? { id: "m1", role: "owner", authUserId: "mock_team@sgawd.com" }
          : null
      ),
      updateMany: vi.fn(),
    },
    release: {
      findUnique: vi.fn(async () => ({
        ...release,
        releaseAt: new Date(Date.now() - 1000),
      })),
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: object }) => ({
        ...release,
        ...data,
        id: release.id,
      })),
    },
  };
  let n = 0;
  const caller = (email: string | null) =>
    appRouter.createCaller({
      prisma: prisma as never,
      ip: `192.0.2.${n}`,
      ipHash: `rel-${n++}`,
      country: "US",
      viewer: email ? mockIdentity(email) : null,
    });

  const input = {
    artistSlug: "sgawd",
    title: "Ginger",
    kind: "single" as const,
    releaseDate: "2027-03-05",
    timezone: "Africa/Lagos",
    cover: null,
    links: [],
  };

  it("only lets the artist's team create releases", async () => {
    await expect(caller(null).releases.save(input)).rejects.toThrow(/Sign in/);
    await expect(
      caller("someone@else.com").releases.save(input)
    ).rejects.toThrow(/isn't on your account/);
    const saved = await caller("team@sgawd.com").releases.save(input);
    expect(saved.releaseAt).toBe("2027-03-04T23:00:00.000Z");
    expect(saved.slug).toBe("ginger");
  });

  it("rejects foreign cover images and fake time zones", async () => {
    await expect(
      caller("team@sgawd.com").releases.save({
        ...input,
        cover: { url: "https://evil.example/x.jpg", path: "x" },
      })
    ).rejects.toThrow(/cover/);
    await expect(
      caller("team@sgawd.com").releases.save({
        ...input,
        timezone: "Mars/Base",
      })
    ).rejects.toThrow();
  });

  it("won't take sign-ups after release day", async () => {
    await expect(
      caller(null).releases.signUp({
        releaseId: release.id,
        email: "ada@example.com",
      })
    ).rejects.toThrow(/already out/);
  });
});
