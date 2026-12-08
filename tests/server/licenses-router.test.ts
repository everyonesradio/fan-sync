import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_CATALOG } from "@/fixtures/demo";
import { appRouter } from "@/server/api/context";
import { hashToken } from "@/server/security/tokens";

vi.mock("@/server/services/email", () => ({
  EmailService: { sendElement: vi.fn().mockResolvedValue([{}]) },
}));
vi.mock("@/server/services/storage", () => ({
  isOwnPhoto: async (url: string) =>
    url.startsWith("https://store.public.blob.vercel-storage.com/"),
  deletePhoto: vi.fn(),
}));
vi.mock("@/server/services/catalog", () => ({
  getCatalog: vi.fn(async () => DEMO_CATALOG),
}));

const artist = {
  id: "a".repeat(24),
  slug: "sgawd",
  spotifyId: "4ufHiOJK9tL0y3QfNwGJ6l",
  name: "SGaWD",
  imageUrl: null,
  followers: 1,
  genres: [],
  theme: null,
  claimed: false,
  licenseCount: 0,
};

const fan = {
  id: "f".repeat(24),
  uuid: "ABC12345678",
  artistId: artist.id,
  artist,
  licenseNumber: 7,
  email: "ada@example.com",
  fullname: "Ada Okafor",
  dob: "04/12/1998",
  editTokenHash: hashToken("correct-token-correct-token"),
  marketingOptIn: true,
  username: "adaokafor",
  location: "Lagos",
  profilePicture: "https://store.public.blob.vercel-storage.com/licenses/x.jpg",
  photoPath: "licenses/x.jpg",
  signature: null,
  signaturePath: "M0 0L1 1Z",
  anthem: null,
  anthemId: null,
  anthemName: null,
  isPublic: true,
  hidden: false,
  timestamp: new Date("2026-12-07"),
};

const makePrisma = () => ({
  fan: {
    findUnique: vi.fn(async () => fan),
    findFirst: vi.fn(async () => null),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      ...fan,
      ...data,
    })),
    update: vi.fn(async () => fan),
    delete: vi.fn(),
  },
  artist: {
    findUnique: vi.fn(async () => artist),
    update: vi.fn(async () => ({ licenseCount: 8 })),
  },
  report: { findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  stub: { findMany: vi.fn(async () => []), deleteMany: vi.fn() },
  fanEvent: {
    findFirst: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
});

let prisma: ReturnType<typeof makePrisma>;
let n = 0;
const caller = (country: string | null = "US") =>
  appRouter.createCaller({
    prisma: prisma as never,
    ip: `198.51.100.${n}`,
    ipHash: `hash-${n++}`,
    country,
  });

const validInput = () => ({
  artistId: artist.id,
  name: "Ada Okafor",
  username: "@adaokafor",
  city: "Lagos",
  email: "ADA@example.com",
  birthDate: "1998-04-12",
  photo: {
    url: "https://store.public.blob.vercel-storage.com/licenses/abc.jpg",
    path: "licenses/abc.jpg",
  },
  signaturePath: "M10 10Q20 20 30 30Z",
  anthem: { id: DEMO_CATALOG[1].id.padEnd(22, "0").slice(0, 22) },
  acceptTerms: true as const,
  marketingOptIn: false,
  isPublic: true,
  bot: { startedAt: Date.now() - 60_000 },
});

beforeEach(() => {
  prisma = makePrisma();
});

describe("licenses.get", () => {
  it("returns the public shape only: no email, date of birth, name or token", async () => {
    const result = await caller().licenses.get({ id: "ABC12345678" });
    const json = JSON.stringify(result);
    expect(result.username).toBe("adaokafor");
    for (const secret of [
      "ada@example.com",
      "04/12/1998",
      "Ada Okafor",
      fan.editTokenHash,
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it("hides licenses we've taken down", async () => {
    prisma.fan.findUnique.mockResolvedValueOnce({ ...fan, hidden: true });
    await expect(caller().licenses.get({ id: "ABC12345678" })).rejects.toThrow(
      /doesn't exist/
    );
  });
});

describe("licenses.manage / update / delete", () => {
  it("rejects a wrong edit token", async () => {
    await expect(
      caller().licenses.manage({
        id: "ABC12345678",
        token: "wrong-token-wrong-token-xx",
      })
    ).rejects.toThrow(/edit link/);
    await expect(
      caller().licenses.delete({
        id: "ABC12345678",
        token: "wrong-token-wrong-token-xx",
      })
    ).rejects.toThrow();
    expect(prisma.fan.delete).not.toHaveBeenCalled();
  });

  it("deletes the record and the photo with the right token", async () => {
    await caller().licenses.delete({
      id: "ABC12345678",
      token: "correct-token-correct-token",
    });
    expect(prisma.fan.delete).toHaveBeenCalled();
  });
});

describe("licenses.create", () => {
  it("creates with a number, stores no birth date, and returns an edit token once", async () => {
    // The fixture catalog ids are short; make the anthem id match the catalog row.
    const input = validInput();
    const catalog = (await import("@/server/services/catalog")) as unknown as {
      getCatalog: ReturnType<typeof vi.fn>;
    };
    catalog.getCatalog.mockResolvedValueOnce([
      { ...DEMO_CATALOG[1], id: input.anthem.id },
    ]);

    const result = await caller().licenses.create(input);
    expect(result.number).toBe(8);
    expect(result.editToken.length).toBeGreaterThan(20);

    const data = (
      prisma.fan.create.mock.calls[0] as unknown as [
        { data: Record<string, unknown> },
      ]
    )[0].data;
    expect(data.email).toBe("ada@example.com");
    expect(data.username).toBe("adaokafor");
    expect(data).not.toHaveProperty("dob");
    expect(data.editTokenHash).toBe(hashToken(result.editToken));
  });

  it("starts the fan's history and ignores artist sharing for unclaimed pages", async () => {
    const input = { ...validInput(), artistOptIn: true };
    const catalog = (await import("@/server/services/catalog")) as unknown as {
      getCatalog: ReturnType<typeof vi.fn>;
    };
    catalog.getCatalog.mockResolvedValueOnce([
      { ...DEMO_CATALOG[1], id: input.anthem.id },
    ]);
    await caller().licenses.create(input);
    const data = (
      prisma.fan.create.mock.calls[0] as unknown as [
        { data: Record<string, unknown> },
      ]
    )[0].data;
    expect(data.artistOptIn).toBe(false);
    expect(prisma.fanEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: "license",
        artistId: artist.id,
      }) as unknown,
    });
  });

  it("takes an icon preset instead of a photo, and the matte finish", async () => {
    const input = {
      ...validInput(),
      photo: { preset: "bolt" as const },
      finish: "matte" as const,
    };
    const catalog = (await import("@/server/services/catalog")) as unknown as {
      getCatalog: ReturnType<typeof vi.fn>;
    };
    catalog.getCatalog.mockResolvedValueOnce([
      { ...DEMO_CATALOG[1], id: input.anthem.id },
    ]);
    await caller().licenses.create(input);
    const data = (
      prisma.fan.create.mock.calls[0] as unknown as [
        { data: Record<string, unknown> },
      ]
    )[0].data;
    expect(data.profilePicture).toBe("/presets/bolt.png");
    expect(data.photoPath).toBeNull();
    expect(data.cardFinish).toBe("matte");
  });

  it("rejects presets that don't exist", async () => {
    await expect(
      caller().licenses.create({
        ...validInput(),
        photo: { preset: "../../etc" as never },
      })
    ).rejects.toThrow();
  });

  it("blocks under-13s and EU under-16s", async () => {
    await expect(
      caller("US").licenses.create({ ...validInput(), birthDate: "2015-01-01" })
    ).rejects.toThrow(/older/);
    await expect(
      caller("FR").licenses.create({ ...validInput(), birthDate: "2012-01-01" })
    ).rejects.toThrow(/older/);
  });

  it("rejects bots, foreign photo urls, and a second license for the same artist", async () => {
    await expect(
      caller().licenses.create({
        ...validInput(),
        bot: { startedAt: Date.now() },
      })
    ).rejects.toThrow();
    await expect(
      caller().licenses.create({
        ...validInput(),
        photo: { url: "https://evil.example/x.jpg", path: "licenses/abc.jpg" },
      })
    ).rejects.toThrow(/photo/);
    prisma.fan.findFirst.mockResolvedValueOnce({ id: "x" } as never);
    await expect(caller().licenses.create(validInput())).rejects.toThrow(
      /already have/
    );
  });

  it("requires accepting the terms", async () => {
    await expect(
      caller().licenses.create({
        ...validInput(),
        acceptTerms: false as unknown as true,
      })
    ).rejects.toThrow();
  });
});
