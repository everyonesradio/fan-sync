// ** Third-Party Imports
import type {
  Listen,
  ListenLink,
  ListenTrack,
  PrismaClient,
} from "@prisma/client";
import { del, head, issueSignedToken, presignUrl } from "@vercel/blob";
import { metric } from "@vercel/functions";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { sign, verifySignature } from "@/server/security/tokens";
import { recordEvent } from "@/server/services/history";

export const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/flac",
  "audio/x-flac",
  "audio/ogg",
];
export const MAX_TRACK_BYTES = 200 * 1024 * 1024;
/** A presigned stream URL lives long enough to finish a long track, not to share. */
const STREAM_MINUTES = 20;

export class ListensUnavailable extends Error {}

/** Token for the private store. Never the public photo store's token. */
export function privateToken() {
  if (!env.PRIVATE_BLOB_READ_WRITE_TOKEN) {
    throw new ListensUnavailable("Private listens aren't set up yet.");
  }
  return env.PRIVATE_BLOB_READ_WRITE_TOKEN;
}

export const trackPrefix = (listenId: string) => `listens/${listenId}/`;

const base = () => env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
export const linkKey = (id: string) => `${id}.${sign("listen-link", id)}`;
export const linkUrl = (id: string) => `${base()}/l/${linkKey(id)}`;
export function parseLinkKey(key: string) {
  const [id, sig] = key.split(".");
  if (!id || !sig || !/^[a-f0-9]{24}$/.test(id)) return null;
  return verifySignature("listen-link", id, sig) ? id : null;
}

export type LinkState = "ok" | "expired" | "revoked" | "used_up";

export function linkState(
  link: Pick<ListenLink, "expiresAt" | "revokedAt" | "playLimit" | "plays">,
  now = new Date()
): LinkState {
  if (link.revokedAt) return "revoked";
  if (link.expiresAt && link.expiresAt <= now) return "expired";
  if (link.playLimit != null && link.plays >= link.playLimit) return "used_up";
  return "ok";
}

export const stateMessage: Record<Exclude<LinkState, "ok">, string> = {
  expired: "This link has expired. Ask the artist's team for a new one.",
  revoked: "This link was turned off by the artist's team.",
  used_up: "This link has used all its plays.",
};

/** Is this an upload we made, in this listen's folder of the private store? */
export async function verifyUpload(listenId: string, pathname: string) {
  if (!pathname.startsWith(trackPrefix(listenId))) return null;
  try {
    const blob = await head(pathname, { token: privateToken() });
    return AUDIO_TYPES.includes(blob.contentType) ? blob : null;
  } catch {
    return null;
  }
}

export async function presignTrack(pathname: string, now = Date.now()) {
  const validUntil = now + STREAM_MINUTES * 60_000;
  const signed = await issueSignedToken({
    pathname,
    operations: ["get"],
    validUntil,
    token: privateToken(),
  });
  const { presignedUrl } = await presignUrl(signed, {
    operation: "get",
    pathname,
    access: "private",
    validUntil,
  });
  return presignedUrl;
}

/** Removes uploads from the private store. Link tracks have nothing to delete. */
export async function deleteTracks(tracks: Pick<ListenTrack, "pathname">[]) {
  const pathnames = tracks.flatMap((t) => (t.pathname ? [t.pathname] : []));
  if (!pathnames.length) return;
  try {
    await del(pathnames, { token: privateToken() });
  } catch (error) {
    console.error("private track delete failed", error);
  }
}

/** Where the listener's browser goes for this track, once a play is spent. */
async function playable(track: ListenTrack) {
  if (track.kind === "link") {
    if (!track.url) throw new Error(`link track ${track.id} has no url`);
    return { url: track.url, embedUrl: track.embedUrl ?? null };
  }
  if (!track.pathname) throw new Error(`upload ${track.id} has no pathname`);
  return { url: await presignTrack(track.pathname), embedUrl: null };
}

/**
 * Starts one play: checks the link, spends a play (atomically, so two tabs
 * can't both take the last one), logs it, and returns where to play it: the
 * artist's link, or a short-lived URL for an upload.
 */
export async function startPlay(
  db: PrismaClient,
  link: ListenLink,
  track: ListenTrack,
  listen?: Pick<Listen, "title">
) {
  const state = linkState(link);
  if (state !== "ok") return { ok: false as const, state };
  // Sign first: if storage is down, the listener keeps their play.
  const { url, embedUrl } = await playable(track);
  const now = new Date();
  const spent = await db.listenLink.updateMany({
    where: {
      id: link.id,
      plays: link.plays,
      OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
    },
    data: {
      plays: { increment: 1 },
      lastOpenedAt: now,
      ...(link.firstOpenedAt ? {} : { firstOpenedAt: now }),
    },
  });
  if (spent.count !== 1)
    return { ok: false as const, state: "used_up" as const };
  const play = await db.listenPlay.create({
    data: {
      linkId: link.id,
      trackId: track.id,
      durationSec: track.durationSec,
    },
  });
  metric("listens.play", 1, {
    audience: link.fanId ? "fan" : "industry",
    kind: track.kind,
  });
  // We can't see how far someone gets on another service, so opening counts.
  if (track.kind === "link" && link.fanId && listen) {
    await heardEarly(db, link, listen);
  }
  return {
    ok: true as const,
    playId: play.id,
    kind: track.kind === "link" ? ("link" as const) : ("upload" as const),
    url,
    embedUrl,
  };
}

/** How far did they get? Only ever moves forward. */
export async function recordProgress(
  db: PrismaClient,
  link: Pick<ListenLink, "id" | "fanId" | "artistId" | "listenId">,
  playId: string,
  sec: number,
  duration: number | null,
  listen?: Pick<Listen, "title">
) {
  const play = await db.listenPlay.findFirst({
    where: { id: playId, linkId: link.id },
  });
  if (!play) return;
  const furthest = Math.max(play.furthestSec, sec);
  await db.listenPlay.update({
    where: { id: play.id },
    data: {
      furthestSec: furthest,
      lastAt: new Date(),
      ...(duration && !play.durationSec ? { durationSec: duration } : {}),
    },
  });
  if (duration) {
    await db.listenTrack.updateMany({
      where: { id: play.trackId, durationSec: null },
      data: { durationSec: duration },
    });
  }
  // A fan who really listened (30s, or half a short track) gets it in their history.
  const total = duration ?? play.durationSec;
  const heard = furthest >= Math.min(30, (total ?? 60) / 2);
  if (heard && listen) await heardEarly(db, link, listen);
}

async function heardEarly(
  db: PrismaClient,
  link: Pick<ListenLink, "fanId" | "artistId" | "listenId">,
  listen: Pick<Listen, "title">
) {
  if (!link.fanId) return;
  await recordEvent(db, {
    fanId: link.fanId,
    artistId: link.artistId,
    type: "listen",
    label: `Heard ${listen.title} early`,
    refId: link.listenId,
  });
}

/** One link's log, per track: plays, furthest point, last heard. */
export function summarizeLog(
  tracks: Pick<ListenTrack, "id" | "title" | "durationSec" | "kind">[],
  log: {
    trackId: string;
    furthestSec: number;
    durationSec: number | null;
    startedAt: Date;
    lastAt: Date;
  }[]
) {
  return tracks.map((t) => {
    const plays = log.filter((p) => p.trackId === t.id);
    const furthest = Math.max(0, ...plays.map((p) => p.furthestSec));
    const duration =
      t.durationSec ?? plays.find((p) => p.durationSec)?.durationSec ?? null;
    const last = plays.reduce<Date | null>(
      (a, p) => (!a || p.lastAt > a ? p.lastAt : a),
      null
    );
    return {
      trackId: t.id,
      title: t.title,
      kind: t.kind,
      plays: plays.length,
      furthestSec: Math.round(furthest),
      durationSec: duration ? Math.round(duration) : null,
      percent: duration
        ? Math.min(100, Math.round((furthest / duration) * 100))
        : null,
      lastAt: last?.toISOString() ?? null,
    };
  });
}
