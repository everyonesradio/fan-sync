/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { csvCell, toCsv } from "@/lib/csv";
import { contrast, themeFromAccent } from "@/lib/color";
import { appRouter } from "@/server/api/context";
import { createSession, readCookie, readSession } from "@/server/auth/session";
import { hashToken } from "@/server/security/tokens";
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
  ownerEmails: ["team@sgawd.com"],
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
      fanEvent: {
        findMany: vi.fn(async () => [
          { fanId: baseFan.id, label: "Got their license" },
          { fanId: baseFan.id, label: "Went to a show" },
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
  });
});

describe("dashboard router", () => {
  let prisma: ReturnType<typeof makePrisma>;
  const makePrisma = () => ({
    artist: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { slug: string; ownerEmails: { has: string } };
        }) =>
          where.slug === artistA.slug &&
          artistA.ownerEmails.includes(where.ownerEmails.has)
            ? artistA
            : null
      ),
      findMany: vi.fn(async () => [{ ...artistA, licenseCount: 3 }]),
      update: vi.fn(async ({ data }: { data: object }) => ({
        ...artistA,
        ...data,
      })),
    },
    fan: {
      count: vi.fn(async () => 3),
      findMany: vi.fn(async () => []),
    },
    loginToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
  });
  let n = 0;
  const caller = (ownerEmail: string | null, setCookie = vi.fn()) =>
    appRouter.createCaller({
      prisma: prisma as never,
      ip: `203.0.113.${n}`,
      ipHash: `dash-${n++}`,
      country: "US",
      ownerEmail,
      setCookie,
    });

  beforeEach(() => {
    prisma = makePrisma();
  });

  it("needs a session", async () => {
    await expect(
      caller(null).dashboard.overview({ slug: "sgawd" })
    ).rejects.toThrow(/Sign in/);
  });

  it("only opens artists on your team", async () => {
    await expect(
      caller("someone@else.com").dashboard.overview({ slug: "sgawd" })
    ).rejects.toThrow(/isn't on your account/);
    const ok = await caller("team@sgawd.com").dashboard.overview({
      slug: "sgawd",
    });
    expect(ok.totals.total).toBe(3);
    expect(ok.artist.owners).toEqual(["team@sgawd.com"]);
  });

  it("emails a link only to team addresses, answering the same either way", async () => {
    const { EmailService } = (await import(
      "@/server/services/email"
    )) as unknown as {
      EmailService: { sendElement: ReturnType<typeof vi.fn> };
    };
    EmailService.sendElement.mockClear();
    prisma.artist.findMany.mockResolvedValueOnce([]);
    expect(
      await caller(null).dashboard.requestLogin({ email: "x@y.com" })
    ).toEqual({ ok: true });
    expect(EmailService.sendElement).not.toHaveBeenCalled();
    expect(
      await caller(null).dashboard.requestLogin({ email: "team@sgawd.com" })
    ).toEqual({ ok: true });
    expect(EmailService.sendElement).toHaveBeenCalledTimes(1);
    expect(prisma.loginToken.create).toHaveBeenCalled();
  });

  it("spends a link once and sets the session cookie", async () => {
    const token = "t".repeat(43);
    prisma.loginToken.findUnique.mockResolvedValueOnce({
      id: "l1",
      email: "team@sgawd.com",
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    } as never);
    const setCookie = vi.fn();
    await caller(null, setCookie).dashboard.verifyLogin({ token });
    expect(setCookie.mock.calls[0]![0]).toMatch(/^fs_artist=.+HttpOnly/);

    prisma.loginToken.findUnique.mockResolvedValueOnce({
      id: "l1",
      email: "team@sgawd.com",
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: new Date(),
    } as never);
    await expect(caller(null).dashboard.verifyLogin({ token })).rejects.toThrow(
      /expired/
    );
  });

  it("won't remove the last owner", async () => {
    await expect(
      caller("team@sgawd.com").dashboard.setOwner({
        slug: "sgawd",
        email: "team@sgawd.com",
        add: false,
      })
    ).rejects.toThrow(/last owner/);
  });
});
