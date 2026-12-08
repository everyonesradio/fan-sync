// ** Third-Party Imports
import type { Artist, Fan, PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";

// ** Custom Components, Hooks, Utils, etc.
import { type FanStats, qualifies } from "@/lib/circle";
import { toCsv } from "@/lib/csv";
import type { Identity } from "@/server/auth/identity";
import { artistStats } from "@/server/services/circle";

type Db = PrismaClient;

export const ROLES = ["owner", "member"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Memberships this person holds: those bound to their account, plus any added
 * for their email that nobody has claimed yet. A membership bound to another
 * account doesn't match on email alone.
 */
export const memberWhere = (viewer: Identity) => ({
  OR: [
    { authUserId: viewer.id },
    {
      email: viewer.email.toLowerCase(),
      OR: [{ authUserId: null }, { authUserId: { isSet: false } }],
    },
  ],
});

/** First sign-in: tie email-only memberships to this account. */
export async function bindMemberships(
  db: Db,
  viewer: Identity,
  members: { id: string; authUserId: string | null }[]
) {
  const ids = members.filter((m) => !m.authUserId).map((m) => m.id);
  if (!ids.length) return;
  await db.artistMember.updateMany({
    where: { id: { in: ids } },
    data: { authUserId: viewer.id, joinedAt: new Date() },
  });
}

/** The artist, if this person is on its team. Same error either way. */
export async function ownedArtist(db: Db, viewer: Identity, slug: string) {
  const artist = await db.artist.findUnique({ where: { slug } });
  const member = artist
    ? await db.artistMember.findFirst({
        where: { artistId: artist.id, ...memberWhere(viewer) },
      })
    : null;
  if (!artist || !member) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "That artist isn't on your account.",
    });
  }
  await bindMemberships(db, viewer, [member]);
  return { ...artist, role: member.role as Role };
}

export async function teamOf(db: Db, artistId: string) {
  const rows = await db.artistMember.findMany({
    where: { artistId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((m) => ({
    email: m.email,
    role: m.role as Role,
    joined: !!m.authUserId,
  }));
}

export const artistImage = (a: Pick<Artist, "headerImageUrl" | "imageUrl">) =>
  a.headerImageUrl ?? a.imageUrl;

/**
 * A fan as their artist's team sees them. Name and email only for fans who
 * opted in to hearing from the artist: owning the list means owning consent too.
 */
export function workspaceFan(fan: Fan, events = 0) {
  const consented = fan.artistOptIn;
  return {
    licenseId: fan.uuid,
    number: fan.licenseNumber,
    username: fan.username,
    city: fan.location,
    anthem: fan.anthemName,
    photoUrl: fan.profilePicture,
    joinedAt: (fan.timestamp ?? new Date(0)).toISOString(),
    optedIn: consented,
    optedInAt: consented ? (fan.artistOptInAt?.toISOString() ?? null) : null,
    name: consented ? fan.fullname : null,
    email: consented ? fan.email : null,
    isPublic: fan.isPublic,
    hidden: fan.hidden,
    events,
  };
}

export type WorkspaceFan = ReturnType<typeof workspaceFan>;

/** Fans per week for the last `weeks` weeks, oldest first. */
export function weeklyCounts(dates: Date[], weeks = 12, now = new Date()) {
  const week = 7 * 86_400_000;
  const counts = new Array<number>(weeks).fill(0);
  for (const d of dates) {
    const ago = Math.floor((now.getTime() - d.getTime()) / week);
    if (ago >= 0 && ago < weeks) counts[weeks - 1 - ago]++;
  }
  return counts;
}

export const EXPORT_HEADER = [
  "license_number",
  "license_id",
  "name",
  "email",
  "username",
  "city",
  "anthem",
  "opted_in_at",
  "licensed_at",
  "shows_attended",
  "tiers",
  "history",
];

/** CSV of every fan who opted in. Export is never a paid feature. */
export async function exportFansCsv(db: Db, artist: Artist) {
  const fans = await db.fan.findMany({
    where: { artistId: artist.id, artistOptIn: true },
    orderBy: { licenseNumber: "asc" },
  });
  const events = await db.fanEvent.findMany({
    where: { artistId: artist.id, fanId: { in: fans.map((f) => f.id) } },
    orderBy: { createdAt: "asc" },
    select: { fanId: true, label: true },
  });
  const stubs = await db.stub.findMany({
    where: { artistId: artist.id, fanId: { in: fans.map((f) => f.id) } },
    select: { fanId: true },
  });
  const tiers = await db.tier.findMany({
    where: { artistId: artist.id },
    orderBy: { position: "asc" },
  });
  const stats = tiers.length
    ? await artistStats(db, artist.id)
    : new Map<string, FanStats>();
  const tierNames = (fanId: string) => {
    const s = stats.get(fanId);
    return s ? tiers.filter((t) => qualifies(t, s)).map((t) => t.name) : [];
  };
  const shows = new Map<string, number>();
  for (const s of stubs) shows.set(s.fanId, (shows.get(s.fanId) ?? 0) + 1);
  const history = new Map<string, string[]>();
  for (const e of events) {
    history.set(e.fanId, [...(history.get(e.fanId) ?? []), e.label]);
  }
  return toCsv(
    EXPORT_HEADER,
    fans.map((f) => [
      f.licenseNumber,
      f.uuid,
      f.fullname,
      f.email,
      f.username,
      f.location,
      f.anthemName,
      f.artistOptInAt,
      f.timestamp,
      shows.get(f.id) ?? 0,
      tierNames(f.id).join("; "),
      (history.get(f.id) ?? []).join("; "),
    ])
  );
}
