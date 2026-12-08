/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { appRouter } from "@/server/api/context";
import { hashToken } from "@/server/security/tokens";
import { parseEventDate, toShow } from "@/server/setlistfm/client";
import { setStub, stubStats } from "@/server/services/stubs";

vi.mock("@vercel/functions", () => ({
  metric: vi.fn(),
  getCache: () => ({ get: async () => null, set: async () => undefined }),
}));

const show = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "5".repeat(24),
  artistId: "a".repeat(24),
  setlistId: "63de4613",
  date: new Date("2025-08-23T12:00:00Z"),
  venue: "Hard Rock Cafe",
  city: "Lagos",
  country: "NG",
  songs: ["Ginger", "Mood"],
  url: null,
  stubCount: 0,
  syncedAt: new Date(),
  ...over,
});

describe("setlist.fm parsing", () => {
  it("reads dd-MM-yyyy as that calendar day everywhere", () => {
    expect(parseEventDate("23-08-2025")?.toISOString()).toBe(
      "2025-08-23T12:00:00.000Z"
    );
    expect(parseEventDate("2025-08-23")).toBeNull();
  });

  it("flattens sets and drops intro tapes", () => {
    const s = toShow({
      id: "x",
      eventDate: "01-02-2025",
      venue: {
        name: "Eko Hotel",
        city: { name: "Lagos", country: { code: "NG" } },
      },
      sets: {
        set: [
          { song: [{ name: "Intro", tape: true }, { name: "Ginger" }] },
          { song: [{ name: "Mood" }] },
        ],
      },
    });
    expect(s).toMatchObject({
      venue: "Eko Hotel",
      country: "NG",
      songs: ["Ginger", "Mood"],
    });
    expect(toShow({ id: "y", eventDate: "01-02-2025" })).toBeNull();
  });
});

describe("stubStats", () => {
  it("counts shows, finds the first and the song heard live most", () => {
    const stats = stubStats([
      { date: new Date("2025-08-23"), songs: ["Ginger", "Mood", "Ginger"] },
      { date: new Date("2023-01-02"), songs: ["Ginger"] },
      { date: new Date("2024-05-05"), songs: ["Mood"] },
    ]);
    expect(stats.count).toBe(3);
    expect(stats.first?.slice(0, 10)).toBe("2023-01-02");
    expect(stats.topSong).toEqual({ name: "Ginger", times: 2 });
    expect(stubStats([{ date: new Date(), songs: ["A"] }]).topSong).toBeNull();
  });
});

const fan = {
  id: "f".repeat(24),
  uuid: "ABC12345678",
  artistId: "a".repeat(24),
  editTokenHash: hashToken("correct-token-correct-token"),
  hidden: false,
};

const makeDb = () => {
  const stubs: { id: string; showId: string; fanId: string }[] = [];
  return {
    stubs,
    db: {
      fan: { findUnique: vi.fn(async () => fan) },
      stub: {
        findFirst: vi.fn(
          async ({ where }: { where: { showId: string } }) =>
            stubs.find((s) => s.showId === where.showId) ?? null
        ),
        create: vi.fn(
          async ({ data }: { data: { showId: string; fanId: string } }) => {
            stubs.push({ id: `s${stubs.length}`, ...data });
          }
        ),
        delete: vi.fn(async ({ where }: { where: { id: string } }) => {
          stubs.splice(
            stubs.findIndex((s) => s.id === where.id),
            1
          );
        }),
        findMany: vi.fn(async () => stubs.map((s) => ({ showId: s.showId }))),
      },
      show: {
        update: vi.fn(),
        findUnique: vi.fn(async () => show()),
        findMany: vi.fn(async () => [show()]),
      },
      fanEvent: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(),
        deleteMany: vi.fn(),
      },
    },
  };
};

describe("setStub", () => {
  it("claims once, writes history dated to the show, and undoes cleanly", async () => {
    const { db, stubs } = makeDb();
    await setStub(db as never, fan, show() as never, true);
    await setStub(db as never, fan, show() as never, true);
    expect(stubs).toHaveLength(1);
    expect(db.show.update).toHaveBeenCalledTimes(1);
    expect(db.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: "show",
        label: "Went to Hard Rock Cafe, Lagos",
        createdAt: show().date,
      }),
    });
    await setStub(db as never, fan, show() as never, false);
    expect(stubs).toHaveLength(0);
    expect(db.fanEvent.deleteMany).toHaveBeenCalled();
  });
});

describe("stubs router", () => {
  let ctx: ReturnType<typeof makeDb>;
  let n = 0;
  const caller = () =>
    appRouter.createCaller({
      prisma: ctx.db as never,
      ip: `198.18.0.${n}`,
      ipHash: `stub-${n++}`,
      country: "US",
    });
  beforeEach(() => {
    ctx = makeDb();
  });

  it("needs the fan's edit link to claim", async () => {
    await expect(
      caller().stubs.set({
        id: fan.uuid,
        token: "wrong-token-wrong-token-xx",
        showId: show().id,
        claimed: true,
      })
    ).rejects.toThrow(/edit link/);
  });

  it("won't claim another artist's show or one that hasn't happened", async () => {
    ctx.db.show.findUnique.mockResolvedValueOnce(
      show({ artistId: "b".repeat(24) })
    );
    await expect(
      caller().stubs.set({
        id: fan.uuid,
        token: "correct-token-correct-token",
        showId: show().id,
        claimed: true,
      })
    ).rejects.toThrow(/isn't here/);
    ctx.db.show.findUnique.mockResolvedValueOnce(
      show({ date: new Date(Date.now() + 86_400_000) })
    );
    await expect(
      caller().stubs.set({
        id: fan.uuid,
        token: "correct-token-correct-token",
        showId: show().id,
        claimed: true,
      })
    ).rejects.toThrow(/isn't here/);
    await caller().stubs.set({
      id: fan.uuid,
      token: "correct-token-correct-token",
      showId: show().id,
      claimed: true,
    });
    expect(ctx.stubs).toHaveLength(1);
  });

  it("shows nothing on a hidden license", async () => {
    ctx.db.fan.findUnique.mockResolvedValueOnce({ ...fan, hidden: true });
    const r = await caller().stubs.forLicense({ id: fan.uuid });
    expect(r.stubs).toEqual([]);
  });
});
