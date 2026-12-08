/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { csvCell, toCsv } from "@/lib/csv";
import { contrast, themeFromAccent } from "@/lib/color";
import { appRouter } from "@/server/api/context";
import { createSession, readCookie, readSession } from "@/server/auth/session";
import { getIdentity, mockIdentity } from "@/server/auth/identity";
import {
  exportFansCsv,
  weeklyCounts,
  workspaceFan,
} from "@/server/services/workspace";

vi.mock("@/server/services/email", () => ({
  EmailService: { sendElement: vi.fn().mockResolvedValue([{}]) },
}));

const artistA = {
  id: "a".repeat(24),
  slug: "sgawd",
  name: "SGaWD",
  claimed: true,
  theme: null,
  imageUrl: null,
  headerImageUrl: null,
};

const baseFan = {
  id: "f".repeat(24),
  uuid: "ABC12345678",
  artistId: artistA.id,
  licenseNumber: 7,
  email: "ada@example.com",
  fullname: "Ada Okafor",
  username: "adaokafor",
  location: "Lagos",
  anthemName: "Ginger",
  profilePicture: "https://x.public.blob.vercel-storage.com/licenses/a.jpg",
  marketingOptIn: true,
  marketingAt: new Date("2026-01-01"),
  artistOptIn: false,
  artistOptInAt: null,
  isPublic: true,
  hidden: false,
  timestamp: new Date("2026-01-01"),
};

describe("sessions", () => {
  it("round-trips an email and rejects tampering and expiry", () => {
    const now = Date.now();
    const s = createSession("Team@SGaWD.com", now);
    expect(readSession(s, now)).toBe("team@sgawd.com");
    const [email, exp, sig] = s.split(".");
    const forged = `${Buffer.from("boss@label.com").toString("base64url")}.${exp}.${sig}`;
    expect(readSession(forged, now)).toBeNull();
    expect(readSession(`${email}.${Number(exp) + 1}.${sig}`, now)).toBeNull();
    expect(readSession(s, now + 31 * 86_400_000)).toBeNull();
    expect(readSession(undefined)).toBeNull();
  });

  it("reads one cookie out of a header", () => {
    expect(readCookie("a=1; fs_artist=x%2Ey; b=2", "fs_artist")).toBe("x.y");
    expect(readCookie(undefined, "fs_artist")).toBeUndefined();
  });
});

describe("csv", () => {
  it("quotes and defuses formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("a,b\r\n1,x");
  });
});

describe("card look", () => {
  it("keeps ink readable on paper whatever color the artist picks", () => {
    for (const hex of ["#FF00FF", "#00FF00", "#FFFF00", "#123456"]) {
      const t = themeFromAccent(hex);
      expect(contrast(t.ink, t.paper)).toBeGreaterThanOrEqual(7);
    }
    expect(themeFromAccent("#777777").accent).toBe("#DAE100");
  });
});

describe("workspace fan", () => {
  it("hides name and email unless the fan chose to share with the artist", () => {
    const hidden = workspaceFan(baseFan as never);
    expect(hidden.name).toBeNull();
    expect(hidden.email).toBeNull();
    // Marketing consent is for FanSync's emails, not for the artist.
    expect(JSON.stringify(hidden)).not.toContain("ada@example.com");
    const shared = workspaceFan({
      ...baseFan,
      artistOptIn: true,
      artistOptInAt: new Date("2026-02-01"),
    } as never);
    expect(shared.email).toBe("ada@example.com");
    expect(shared.optedInAt).toBe("2026-02-01T00:00:00.000Z");
  });

  it("counts licenses per week", () => {
    const now = new Date("2026-03-01");
    const day = 86_400_000;
    const counts = weeklyCounts(
      [now, new Date(now.getTime() - day), new Date(now.getTime() - 8 * day)],
      4,
      now
    );
    expect(counts).toEqual([0, 0, 1, 2]);
  });

  it("exports only fans who shared, with their history", async () => {
    const db = {
      fan: {
        findMany: vi.fn(async () => [
          {
            ...baseFan,
            artistOptIn: true,
            artistOptInAt: new Date("2026-02-01"),
          },
        ]),
      },
      stub: { findMany: vi.fn(async () => []), deleteMany: vi.fn() },
      tier: {
        findMany: vi.fn(async () => [
          {
            id: "t1",
            name: "Front Row",
            match: "any",
            rules: [{ metric: "shows", min: 1 }],
          },
          {
            id: "t2",
            name: "Day Ones",
            match: "any",
            rules: [{ metric: "licenseDays", min: 100000 }],
          },
        ]),
      },
      fanEvent: {
        findMany: vi.fn(async () => [
          { fanId: baseFan.id, label: "Got their license" },
          { fanId: baseFan.id, label: "Went to a show" },
        ]),
        groupBy: vi.fn(async () => [
          { fanId: baseFan.id, type: "show", _count: { _all: 1 } },
        ]),
      },
    };
    const csv = await exportFansCsv(db as never, artistA as never);
    expect(db.fan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { artistId: artistA.id, artistOptIn: true },
      })
    );
    expect(csv.split("\r\n")[1]).toContain("ada@example.com");
    expect(csv).toContain("Got their license; Went to a show");
    expect(csv.split("\r\n")[0]).toContain("tiers");
    expect(csv).toContain(",Front Row,");
    expect(csv).not.toContain("Day Ones");
  });
});

describe("mock identity", () => {
  it("reads the signed cookie and gives a stable provider-style id", () => {
    const cookie = `fs_artist=${encodeURIComponent(createSession("Team@SGaWD.com"))}`;
    expect(getIdentity({ headers: { cookie } })).toEqual({
      id: "mock_team@sgawd.com",
      email: "team@sgawd.com",
    });
    expect(getIdentity({ headers: { cookie: "fs_artist=forged.1.x" } })).toBe(
      null
    );
    expect(getIdentity({ headers: {} })).toBe(null);
  });
});

type Member = {
  id: string;
  artistId: string;
  email: string;
  authUserId: string | null;
  role: string;
  createdAt: Date;
};

/** Enough of Prisma's where-matching for memberWhere(). */
const matches = (m: Member, where: Record<string, unknown>): boolean =>
  Object.entries(where).every(([k, v]) => {
    if (k === "OR") {
      return (v as Record<string, unknown>[]).some((w) => matches(m, w));
    }
    const value = m[k as keyof Member];
    if (v && typeof v === "object" && "isSet" in v) return value == null;
    if (v && typeof v === "object" && "in" in v) {
      return (v as { in: unknown[] }).in.includes(value);
    }
    return value === v;
  });

describe("dashboard router", () => {
  let prisma: ReturnType<typeof makePrisma>;
  let members: Member[];
  const member = (
    email: string,
    role = "owner",
    authUserId: string | null = null
  ): Member => ({
    id: `m-${email}`,
    artistId: artistA.id,
    email,
    authUserId,
    role,
    createdAt: new Date(),
  });
  const makePrisma = () => ({
    artist: {
      findUnique: vi.fn(async ({ where }: { where: { slug: string } }) =>
        where.slug === artistA.slug ? artistA : null
      ),
      update: vi.fn(async ({ data }: { data: object }) => ({
        ...artistA,
        ...data,
      })),
    },
    artistMember: {
      findFirst: vi.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          members.find((m) => matches(m, where)) ?? null
      ),
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where: Record<string, unknown>;
          include?: object;
        }) =>
          members
            .filter((m) => matches(m, where))
            .map((m) =>
              include ? { ...m, artist: { ...artistA, licenseCount: 3 } } : m
            )
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Partial<Member>;
        }) => {
          const hit = members.filter((m) => matches(m, where));
          hit.forEach((m) => Object.assign(m, data));
          return { count: hit.length };
        }
      ),
      upsert: vi.fn(async ({ create }: { create: Member }) => {
        members.push({
          ...create,
          id: `m-${create.email}`,
          createdAt: new Date(),
        });
      }),
      deleteMany: vi.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          members = members.filter((m) => !matches(m, where));
        }
      ),
    },
    fan: {
      count: vi.fn(async () => 3),
      findMany: vi.fn(async () => []),
    },
  });
  let n = 0;
  const caller = (email: string | null, setCookie = vi.fn()) =>
    appRouter.createCaller({
      prisma: prisma as never,
      ip: `203.0.113.${n}`,
      ipHash: `dash-${n++}`,
      country: "US",
      viewer: email ? mockIdentity(email) : null,
      setCookie,
    });

  beforeEach(() => {
    members = [member("team@sgawd.com")];
    prisma = makePrisma();
  });

  it("needs a session", async () => {
    await expect(
      caller(null).dashboard.overview({ slug: "sgawd" })
    ).rejects.toThrow(/Sign in/);
  });

  it("only opens artists on your team, and binds the membership on first visit", async () => {
    await expect(
      caller("someone@else.com").dashboard.overview({ slug: "sgawd" })
    ).rejects.toThrow(/isn't on your account/);
    const ok = await caller("team@sgawd.com").dashboard.overview({
      slug: "sgawd",
    });
    expect(ok.totals.total).toBe(3);
    expect(ok.role).toBe("owner");
    expect(members[0]!.authUserId).toBe("mock_team@sgawd.com");
    expect(ok.team).toEqual([
      { email: "team@sgawd.com", role: "owner", joined: true },
    ]);
  });

  it("doesn't let another account in on email once a membership is bound", async () => {
    members = [member("team@sgawd.com", "owner", "user_real")];
    await expect(
      caller("team@sgawd.com").dashboard.overview({ slug: "sgawd" })
    ).rejects.toThrow(/isn't on your account/);
  });

  it("lists your artists in me", async () => {
    const me = await caller("team@sgawd.com").dashboard.me();
    expect(me?.artists.map((a) => a.slug)).toEqual(["sgawd"]);
    expect(await caller(null).dashboard.me()).toBeNull();
  });

  it("signs in with the mock and sets the session cookie", async () => {
    const setCookie = vi.fn();
    await caller(null, setCookie).dashboard.signIn({ email: "Team@SGaWD.com" });
    expect(setCookie.mock.calls[0]![0]).toMatch(/^fs_artist=.+HttpOnly/);
  });

  it("lets owners manage the team, never removing the last owner", async () => {
    await expect(
      caller("team@sgawd.com").dashboard.setMember({
        slug: "sgawd",
        email: "team@sgawd.com",
        add: false,
      })
    ).rejects.toThrow(/last one/);
    const { team } = await caller("team@sgawd.com").dashboard.setMember({
      slug: "sgawd",
      email: "intern@sgawd.com",
      add: true,
    });
    expect(team.map((m) => [m.email, m.role])).toContainEqual([
      "intern@sgawd.com",
      "member",
    ]);
    await expect(
      caller("intern@sgawd.com").dashboard.setMember({
        slug: "sgawd",
        email: "team@sgawd.com",
        add: false,
      })
    ).rejects.toThrow(/Only owners/);
  });
});
