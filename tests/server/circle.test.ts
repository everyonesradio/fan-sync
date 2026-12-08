/* eslint-disable @typescript-eslint/no-unsafe-assignment */
// ** Third-Party Imports
import { beforeEach, describe, expect, it, vi } from "vitest";

// ** Custom Components, Hooks, Utils, etc.
import { appRouter } from "@/server/api/context";
import { parseCodes } from "@/server/api/routers/circle";
import { mockIdentity } from "@/server/auth/identity";
import { hashToken } from "@/server/security/tokens";
import {
  claimPerk,
  fanStats,
  membership,
  sendPerkUnlockEmails,
} from "@/server/services/circle";
import { EmailService } from "@/server/services/email";

vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));
vi.mock("@/server/services/email", () => ({
  EmailService: { sendElement: vi.fn().mockResolvedValue([{}]) },
}));

const now = new Date("2027-03-01T12:00:00Z");
const A = "a".repeat(24);
const fan = {
  id: "f".repeat(24),
  uuid: "ADA00001204",
  artistId: A,
  timestamp: new Date("2026-12-01T12:00:00Z"), // 90 days before `now`
};
const tier = {
  id: "1".repeat(24),
  artistId: A,
  name: "Inner Circle",
  description: null,
  match: "any",
  rules: [{ metric: "shows", min: 2 }],
  position: 0,
  createdAt: now,
};
const perk = (over: Record<string, unknown> = {}) => ({
  id: "2".repeat(24),
  artistId: A,
  tierIds: [tier.id],
  kind: "presale",
  title: "Lagos presale",
  description: null,
  code: "SGAWDLAGOS" as string | null,
  url: null,
  availableAt: null as Date | null,
  endsAt: null as Date | null,
  notifiedAt: null as Date | null,
  createdAt: now,
  ...over,
});
const events = (shows: number) => [
  { type: "license", createdAt: fan.timestamp },
  ...Array.from({ length: shows }, () => ({ type: "show", createdAt: now })),
];

const db = (shows = 2) => ({
  fanEvent: {
    findMany: vi.fn(async () => events(shows)),
    findFirst: vi.fn(async () => null),
    create: vi.fn(),
    groupBy: vi.fn(async () => [
      { fanId: fan.id, type: "show", _count: { _all: shows } },
    ]),
  },
  tier: { findMany: vi.fn(async () => [tier]) },
  perk: {
    findMany: vi.fn(async () => [perk()]),
    updateMany: vi.fn(async () => ({ count: 1 })),
  },
  perkClaim: {
    findMany: vi.fn(async () => []),
    findUnique: vi.fn(async () => null),
    findUniqueOrThrow: vi.fn(),
    create: vi.fn(async ({ data }: { data: object }) => data),
  },
  perkCode: {
    findFirst: vi.fn(),
    updateMany: vi.fn(async () => ({ count: 1 })),
  },
  fan: {
    findMany: vi.fn(async () => [
      { id: fan.id, uuid: fan.uuid, timestamp: fan.timestamp },
    ]),
  },
});

describe("fan stats & membership", () => {
  it("counts history by type & license age", async () => {
    const s = await fanStats(db(3) as never, fan, A, now);
    expect(s).toEqual({ shows: 3, presaves: 0, listens: 0, licenseDays: 90 });
  });

  it("shows progress, hides codes until claimed & records joining once", async () => {
    const d = db(1);
    const m = await membership(d as never, fan, now);
    expect(m.tiers[0]).toMatchObject({ member: false });
    expect(m.tiers[0]!.progress[0]).toMatchObject({ have: 1, min: 2 });
    expect(m.perks[0]).toMatchObject({ unlocked: false, code: null });
    expect(JSON.stringify(m)).not.toContain("SGAWDLAGOS");
    expect(d.fanEvent.create).not.toHaveBeenCalled();

    const d2 = db(2);
    const m2 = await membership(d2 as never, fan, now);
    expect(m2.tiers[0]!.member).toBe(true);
    expect(m2.perks[0]).toMatchObject({ unlocked: true, code: null });
    expect(d2.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: "tier",
        label: "Joined Inner Circle",
        refId: tier.id,
      }),
    });
  });
});

describe("claimPerk", () => {
  it("gives members the shared code", async () => {
    const c = await claimPerk(db() as never, perk() as never, fan, now);
    expect(c).toMatchObject({ code: "SGAWDLAGOS", fanId: fan.id });
  });

  it("refuses fans outside the tier, and perks not open yet or over", async () => {
    await expect(
      claimPerk(db(1) as never, perk() as never, fan, now)
    ).rejects.toThrow(/another tier/);
    await expect(
      claimPerk(
        db() as never,
        perk({ availableAt: new Date("2027-03-02") }) as never,
        fan,
        now
      )
    ).rejects.toThrow(/isn't open yet/);
    await expect(
      claimPerk(
        db() as never,
        perk({ endsAt: new Date("2027-02-01") }) as never,
        fan,
        now
      )
    ).rejects.toThrow(/ended/);
  });

  it("hands out one unique code each, atomically, and says when they run out", async () => {
    const d = db();
    d.perkCode.findFirst
      .mockResolvedValueOnce(null) // fan holds none yet
      .mockResolvedValueOnce({ id: "c1", code: "A7K2" }) // taken by someone else
      .mockResolvedValueOnce({ id: "c2", code: "B9Q4" });
    d.perkCode.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    const c = await claimPerk(
      d as never,
      perk({ code: null }) as never,
      fan,
      now
    );
    expect(c).toMatchObject({ code: "B9Q4" });

    const empty = db();
    empty.perkCode.findFirst.mockResolvedValue(null);
    await expect(
      claimPerk(empty as never, perk({ code: null }) as never, fan, now)
    ).rejects.toThrow(/Every code/);
  });

  it("returns the existing claim instead of a second code", async () => {
    const d = db();
    d.perkClaim.findUnique.mockResolvedValueOnce({ code: "A7K2" } as never);
    const c = await claimPerk(
      d as never,
      perk({ code: null }) as never,
      fan,
      now
    );
    expect(c).toEqual({ code: "A7K2" });
    expect(d.perkCode.findFirst).not.toHaveBeenCalled();
  });
});

describe("perk unlock emails", () => {
  beforeEach(() => vi.mocked(EmailService.sendElement).mockClear());

  it("emails opted-in members once when a perk opens", async () => {
    const d = db();
    d.perk.findMany.mockResolvedValueOnce([
      { ...perk(), artist: { name: "SGaWD", theme: null } },
    ] as never);
    d.fan.findMany
      .mockResolvedValueOnce([
        { id: fan.id, uuid: fan.uuid, timestamp: fan.timestamp },
      ])
      .mockResolvedValueOnce([
        { uuid: fan.uuid, email: "ada@example.com", username: "ada" },
      ] as never);
    const r = await sendPerkUnlockEmails(d as never, now);
    expect(r).toEqual({ perks: 1, sent: 1 });
    expect(d.fan.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ marketingOptIn: true }),
      })
    );
    const msg = vi.mocked(EmailService.sendElement).mock.calls[0]![1];
    expect(msg).toMatchObject({ to: "ada@example.com" });
    expect(JSON.stringify(msg)).toContain("List-Unsubscribe");
  });

  it("skips perks another run already took, ones not open, and stale ones", async () => {
    const d = db();
    d.perk.findMany.mockResolvedValueOnce([
      { ...perk({ id: "x".repeat(24) }), artist: { name: "S", theme: null } },
      {
        ...perk({ availableAt: new Date("2027-03-05") }),
        artist: { name: "S", theme: null },
      },
      {
        ...perk({ availableAt: new Date("2027-02-01") }),
        artist: { name: "S", theme: null },
      },
    ] as never);
    d.perk.updateMany
      .mockResolvedValueOnce({ count: 0 }) // taken by a parallel run
      .mockResolvedValueOnce({ count: 1 }); // stale: marked, not sent
    const r = await sendPerkUnlockEmails(d as never, now);
    expect(r).toEqual({ perks: 0, sent: 0 });
    expect(d.perk.updateMany).toHaveBeenCalledTimes(2);
    expect(EmailService.sendElement).not.toHaveBeenCalled();
  });
});

describe("circle router", () => {
  const editToken = "correct-token-correct-token";
  const prisma = {
    ...db(),
    fan: {
      findUnique: vi.fn(async () => ({
        ...fan,
        hidden: false,
        editTokenHash: hashToken(editToken),
      })),
    },
    perk: { findFirst: vi.fn(async () => perk()) },
    artistMember: { findMany: vi.fn(async () => []), updateMany: vi.fn() },
    artist: { findFirst: vi.fn(async () => null) },
  };
  let n = 0;
  const caller = (email: string | null = null) =>
    appRouter.createCaller({
      prisma: prisma as never,
      ip: `198.18.0.${n}`,
      ipHash: `circle-${n++}`,
      country: "US",
      viewer: email ? mockIdentity(email) : null,
    });

  it("needs the edit link to see or claim perks", async () => {
    await expect(
      caller().circle.mine({
        id: fan.uuid,
        token: "wrong-token-wrong-token-xx",
      })
    ).rejects.toThrow(/edit link/);
    await expect(
      caller().circle.claim({
        id: fan.uuid,
        token: "wrong-token-wrong-token-xx",
        perkId: perk().id,
      })
    ).rejects.toThrow(/edit link/);
    const ok = await caller().circle.claim({
      id: fan.uuid,
      token: editToken,
      perkId: perk().id,
    });
    expect(ok).toEqual({ code: "SGAWDLAGOS", url: null });
  });

  it("shows tier names on the public license, never perks", async () => {
    const b = await caller().circle.badges({ id: fan.uuid });
    expect(b).toEqual(["Inner Circle"]);
  });

  it("keeps tier & perk editing to the team", async () => {
    await expect(
      caller().circle.saveTier({
        artistSlug: "sgawd",
        name: "X",
        description: null,
        match: "any",
        rules: [],
      })
    ).rejects.toThrow(/Sign in/);
  });

  it("cleans pasted code lists", () => {
    expect(parseCodes("A1\n A2 ,A1\n\n" + "x".repeat(65))).toEqual([
      "A1",
      "A2",
    ]);
  });
});
