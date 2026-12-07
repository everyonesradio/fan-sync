// ** Third-Party Imports
import type { Artist, Fan, PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";

// ** Custom Components, Hooks, Utils, etc.
import { toCsv } from "@/lib/csv";

type Db = PrismaClient;

/** The artist, if this signed-in email is on its team. Same error either way. */
export async function ownedArtist(db: Db, email: string, slug: string) {
  const artist = await db.artist.findFirst({
    where: { slug, ownerEmails: { has: email.toLowerCase() } },
  });
  if (!artist) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "That artist isn't on your account.",
    });
  }
  return artist;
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
    optedInAt: consented ? fan.artistOptInAt?.toISOString() ?? null : null,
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
      (history.get(f.id) ?? []).join("; "),
    ])
  );
}
