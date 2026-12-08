// ** Third-Party Imports
import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { HOUSE_THEME } from "@/lib/color";
import { parseMusicLink } from "@/lib/music-links";
import {
  ListenInviteEmail,
  listenInviteSubject,
} from "@/server/emails/listen-invite";
import { rateLimit } from "@/server/security/rate-limit";
import { verifyEditToken } from "@/server/security/tokens";
import { fanStats, memberTierIds } from "@/server/services/circle";
import { EmailService } from "@/server/services/email";
import {
  deleteTracks,
  linkState,
  linkUrl,
  ListensUnavailable,
  parseLinkKey,
  recordProgress,
  startPlay,
  stateMessage,
  summarizeLog,
  verifyUpload,
} from "@/server/services/listens";
import { artistImage, ownedArtist } from "@/server/services/workspace";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const artistSlug = z.string().min(1).max(80);
const licenseId = z.string().regex(/^[A-Z]{3}\d{8}$/);
const editToken = z.string().min(20).max(64);
const key = z.string().min(30).max(120);
const email = z.string().trim().toLowerCase().email().max(200);
const CONTACT_KINDS = ["press", "curator", "collaborator", "other"] as const;
const progress = {
  playId: objectId,
  sec: z.number().min(0).max(36_000),
  duration: z.number().min(0).max(36_000).nullable(),
};

const unavailable = (error: unknown) =>
  error instanceof ListensUnavailable
    ? new TRPCError({ code: "SERVICE_UNAVAILABLE", message: error.message })
    : error;

async function linkByKey(db: PrismaClient, k: string) {
  const id = parseLinkKey(k);
  const link = id
    ? await db.listenLink.findUnique({
        where: { id },
        include: {
          listen: {
            include: {
              artist: true,
              tracks: { orderBy: { position: "asc" } },
            },
          },
        },
      })
    : null;
  if (!link) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "That link isn't valid.",
    });
  }
  return link;
}

async function fanByToken(db: PrismaClient, id: string, token: string) {
  const fan = await db.fan.findUnique({ where: { uuid: id } });
  if (!fan || !verifyEditToken(token, fan.editTokenHash) || !fan.artistId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "That edit link isn't valid. Ask for a new one.",
    });
  }
  return { ...fan, artistId: fan.artistId };
}

/** What a listener sees before playing. Never the URL: that costs a play. */
/** An early listen with no tiers is for every license holder. */
const inTiers = (listenTiers: string[], mine: string[]) =>
  !listenTiers.length || listenTiers.some((t) => mine.includes(t));

async function fanTiers(
  db: PrismaClient,
  fan: { id: string; timestamp: Date | null; artistId: string }
) {
  const tiers = await db.tier.findMany({ where: { artistId: fan.artistId } });
  if (!tiers.length) return [];
  return memberTierIds(tiers, await fanStats(db, fan, fan.artistId));
}

const publicTrack = (t: {
  id: string;
  title: string;
  kind: string;
  provider: string | null;
  durationSec: number | null;
}) => ({
  id: t.id,
  title: t.title,
  kind: t.kind === "link" ? ("link" as const) : ("upload" as const),
  provider: t.provider,
  durationSec: t.durationSec,
});

const played = (r: {
  playId: string;
  kind: "link" | "upload";
  url: string;
  embedUrl: string | null;
}) => ({
  playId: r.playId,
  kind: r.kind,
  url: r.url,
  embedUrl: r.embedUrl,
});

export const listensRouter = createTRPCRouter({
  // ---- Listener (industry link) ----

  /** What the listener sees. Never a stream URL: those come from `play`. */
  open: publicProcedure
    .input(z.object({ key }))
    .query(async ({ ctx, input }) => {
      await rateLimit("listen", ctx.ipHash);
      const link = await linkByKey(ctx.prisma, input.key);
      const state = linkState(link);
      const a = link.listen.artist;
      return {
        state,
        message: state === "ok" ? null : stateMessage[state],
        recipient: link.label,
        expiresAt: link.expiresAt?.toISOString() ?? null,
        playsLeft:
          link.playLimit == null
            ? null
            : Math.max(0, link.playLimit - link.plays),
        listen: {
          title: link.listen.title,
          note: link.listen.note,
          tracks: state === "ok" ? link.listen.tracks.map(publicTrack) : [],
        },
        artist: {
          name: a.name,
          imageUrl: artistImage(a),
          theme: a.theme ?? HOUSE_THEME,
        },
      };
    }),

  play: publicProcedure
    .input(z.object({ key, trackId: objectId }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("listen", ctx.ipHash);
      const link = await linkByKey(ctx.prisma, input.key);
      const track = link.listen.tracks.find((t) => t.id === input.trackId);
      if (!track) throw new TRPCError({ code: "NOT_FOUND" });
      try {
        const r = await startPlay(ctx.prisma, link, track);
        if (!r.ok) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: stateMessage[r.state],
          });
        }
        return played(r);
      } catch (error) {
        throw unavailable(error);
      }
    }),

  progress: publicProcedure
    .input(z.object({ key, ...progress }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("listen", ctx.ipHash);
      const link = await linkByKey(ctx.prisma, input.key);
      await recordProgress(
        ctx.prisma,
        link,
        input.playId,
        input.sec,
        input.duration
      );
      return { ok: true };
    }),

  // ---- Fans: early listens from the manage link ----

  fanListens: publicProcedure
    .input(z.object({ id: licenseId, token: editToken }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const listens = await ctx.prisma.listen.findMany({
        where: { artistId: fan.artistId, fanMode: true },
        include: { tracks: { orderBy: { position: "asc" } } },
        orderBy: { createdAt: "desc" },
      });
      const mine = await fanTiers(ctx.prisma, fan);
      return listens
        .filter((l) => l.tracks.length && inTiers(l.tierIds, mine))
        .map((l) => ({
          id: l.id,
          title: l.title,
          note: l.note,
          tracks: l.tracks.map(publicTrack),
        }));
    }),

  fanPlay: publicProcedure
    .input(
      z.object({
        id: licenseId,
        token: editToken,
        listenId: objectId,
        trackId: objectId,
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("listen", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.listenId, artistId: fan.artistId, fanMode: true },
        include: { tracks: true },
      });
      const track = listen?.tracks.find((t) => t.id === input.trackId);
      if (!listen || !track) throw new TRPCError({ code: "NOT_FOUND" });
      if (!inTiers(listen.tierIds, await fanTiers(ctx.prisma, fan))) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This early listen is for another tier.",
        });
      }
      const link =
        (await ctx.prisma.listenLink.findFirst({
          where: { listenId: listen.id, fanId: fan.id },
        })) ??
        (await ctx.prisma.listenLink.create({
          data: {
            listenId: listen.id,
            artistId: fan.artistId,
            fanId: fan.id,
            label: `@${fan.username}`,
          },
        }));
      try {
        const r = await startPlay(ctx.prisma, link, track, listen);
        if (!r.ok) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: stateMessage[r.state],
          });
        }
        return played(r);
      } catch (error) {
        throw unavailable(error);
      }
    }),

  fanProgress: publicProcedure
    .input(z.object({ id: licenseId, token: editToken, ...progress }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("listen", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const play = await ctx.prisma.listenPlay.findUnique({
        where: { id: input.playId },
        include: { link: { include: { listen: true } } },
      });
      if (!play || play.link.fanId !== fan.id)
        throw new TRPCError({ code: "NOT_FOUND" });
      await recordProgress(
        ctx.prisma,
        play.link,
        play.id,
        input.sec,
        input.duration,
        play.link.listen
      );
      return { ok: true };
    }),

  // ---- Artist dashboard ----

  list: ownerProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listens = await ctx.prisma.listen.findMany({
        where: { artistId: artist.id },
        include: {
          tracks: true,
          links: { select: { plays: true, fanId: true, firstOpenedAt: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return listens.map((l) => ({
        id: l.id,
        title: l.title,
        fanMode: l.fanMode,
        tracks: l.tracks.length,
        links: l.links.filter((k) => !k.fanId).length,
        opened: l.links.filter((k) => k.firstOpenedAt).length,
        plays: l.links.reduce((a, k) => a + k.plays, 0),
        createdAt: l.createdAt.toISOString(),
      }));
    }),

  save: ownerProcedure
    .input(
      z.object({
        artistSlug,
        id: objectId.optional(),
        title: z.string().trim().min(1).max(120),
        note: z.string().trim().max(500).nullable(),
        fanMode: z.boolean(),
        tierIds: z.array(objectId).max(10).default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const tierIds = input.tierIds.length
        ? (
            await ctx.prisma.tier.findMany({
              where: { artistId: artist.id, id: { in: input.tierIds } },
              select: { id: true },
            })
          ).map((t) => t.id)
        : [];
      const data = {
        title: input.title,
        note: input.note || null,
        fanMode: input.fanMode,
        tierIds: input.fanMode ? tierIds : [],
      };
      if (input.id) {
        const r = await ctx.prisma.listen.updateMany({
          where: { id: input.id, artistId: artist.id },
          data,
        });
        if (!r.count) throw new TRPCError({ code: "NOT_FOUND" });
        return { id: input.id };
      }
      const created = await ctx.prisma.listen.create({
        data: { ...data, artistId: artist.id },
      });
      return { id: created.id };
    }),

  remove: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.id, artistId: artist.id },
        include: { tracks: true },
      });
      if (!listen) throw new TRPCError({ code: "NOT_FOUND" });
      await deleteTracks(listen.tracks);
      await ctx.prisma.listen.delete({ where: { id: listen.id } });
      return { ok: true };
    }),

  /** Everything about one listen: tracks, links and each link's log. */
  get: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.id, artistId: artist.id },
        include: {
          tracks: { orderBy: { position: "asc" } },
          links: {
            include: { contact: true, fan: true, log: true },
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (!listen) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        id: listen.id,
        title: listen.title,
        note: listen.note,
        fanMode: listen.fanMode,
        tierIds: listen.tierIds,
        tracks: listen.tracks.map((t) => ({
          ...publicTrack(t),
          url: t.url,
          size: t.size,
          contentType: t.contentType,
        })),
        links: listen.links.map((k) => ({
          id: k.id,
          label: k.label,
          kind: k.fanId ? ("fan" as const) : ("industry" as const),
          // Fans appear by username only: contact details stay behind artist opt-in.
          email: k.contact?.email ?? null,
          outlet: k.contact?.outlet ?? null,
          url: k.fanId ? null : linkUrl(k.id),
          state: linkState(k),
          expiresAt: k.expiresAt?.toISOString() ?? null,
          playLimit: k.playLimit,
          plays: k.plays,
          firstOpenedAt: k.firstOpenedAt?.toISOString() ?? null,
          lastOpenedAt: k.lastOpenedAt?.toISOString() ?? null,
          emailedAt: k.emailedAt?.toISOString() ?? null,
          tracks: summarizeLog(listen.tracks, k.log),
        })),
      };
    }),

  /** The main way in: a link the artist already has (SoundCloud, Dropbox, …). */
  addLink: ownerProcedure
    .input(
      z.object({
        artistSlug,
        listenId: objectId,
        url: z.string().trim().min(8).max(2000),
        title: z.string().trim().min(1).max(120),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.listenId, artistId: artist.id },
        include: { tracks: { select: { id: true } } },
      });
      if (!listen) throw new TRPCError({ code: "NOT_FOUND" });
      const parsed = parseMusicLink(input.url);
      if (!parsed) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Paste a full link that starts with https://",
        });
      }
      const t = await ctx.prisma.listenTrack.create({
        data: {
          listenId: listen.id,
          title: input.title,
          kind: "link",
          url: parsed.url,
          provider: parsed.provider,
          embedUrl: parsed.embedUrl,
          position: listen.tracks.length,
        },
      });
      return { id: t.id, provider: parsed.provider };
    }),

  /** After the browser uploads to the private store, register the track. */
  addTrack: ownerProcedure
    .input(
      z.object({
        artistSlug,
        listenId: objectId,
        pathname: z.string().max(300),
        title: z.string().trim().min(1).max(120),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.listenId, artistId: artist.id },
        include: { tracks: true },
      });
      if (!listen) throw new TRPCError({ code: "NOT_FOUND" });
      let blob;
      try {
        blob = await verifyUpload(listen.id, input.pathname);
      } catch (error) {
        throw unavailable(error);
      }
      if (!blob) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Upload the track again.",
        });
      }
      const t = await ctx.prisma.listenTrack.create({
        data: {
          listenId: listen.id,
          title: input.title,
          kind: "upload",
          pathname: blob.pathname,
          contentType: blob.contentType,
          size: blob.size,
          position: listen.tracks.length,
        },
      });
      return { id: t.id };
    }),

  removeTrack: ownerProcedure
    .input(z.object({ artistSlug, trackId: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const track = await ctx.prisma.listenTrack.findUnique({
        where: { id: input.trackId },
        include: { listen: true },
      });
      if (!track || track.listen.artistId !== artist.id)
        throw new TRPCError({ code: "NOT_FOUND" });
      await deleteTracks([track]);
      await ctx.prisma.listenTrack.delete({ where: { id: track.id } });
      return { ok: true };
    }),

  contacts: ownerProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const rows = await ctx.prisma.contact.findMany({
        where: { artistId: artist.id },
        orderBy: { name: "asc" },
      });
      return rows.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        kind: c.kind,
        outlet: c.outlet,
      }));
    }),

  removeContact: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      await ctx.prisma.contact.deleteMany({
        where: { id: input.id, artistId: artist.id },
      });
      return { ok: true };
    }),

  /** A link for one person: an existing contact or a new one. Optionally emailed. */
  createLink: ownerProcedure
    .input(
      z.object({
        artistSlug,
        listenId: objectId,
        contactId: objectId.optional(),
        contact: z
          .object({
            name: z.string().trim().min(1).max(100),
            email,
            kind: z.enum(CONTACT_KINDS),
            outlet: z.string().trim().max(100).nullable(),
          })
          .optional(),
        expiresAt: z.string().datetime().nullable(),
        playLimit: z.number().int().min(1).max(1000).nullable(),
        send: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const listen = await ctx.prisma.listen.findFirst({
        where: { id: input.listenId, artistId: artist.id },
      });
      if (!listen) throw new TRPCError({ code: "NOT_FOUND" });
      const contact = input.contactId
        ? await ctx.prisma.contact.findFirst({
            where: { id: input.contactId, artistId: artist.id },
          })
        : input.contact
          ? await ctx.prisma.contact.upsert({
              where: {
                artistId_email: {
                  artistId: artist.id,
                  email: input.contact.email,
                },
              },
              create: { ...input.contact, artistId: artist.id },
              update: {
                name: input.contact.name,
                kind: input.contact.kind,
                outlet: input.contact.outlet,
              },
            })
          : null;
      if (!contact) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Pick who this link is for.",
        });
      }
      const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
      if (expiresAt && expiresAt <= new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Pick an expiry in the future.",
        });
      }
      const link = await ctx.prisma.listenLink.create({
        data: {
          listenId: listen.id,
          artistId: artist.id,
          contactId: contact.id,
          label: contact.name,
          expiresAt,
          playLimit: input.playLimit,
        },
      });
      const url = linkUrl(link.id);
      if (input.send) {
        await EmailService.sendElement(
          ListenInviteEmail({
            artistName: artist.name,
            title: listen.title,
            recipient: contact.name,
            note: listen.note,
            url,
            expires: expiresAt?.toUTCString().slice(0, 16) ?? null,
            accent: (artist.theme ?? HOUSE_THEME).accent,
            postalAddress: env.MAIL_POSTAL_ADDRESS,
          }),
          {
            to: contact.email,
            subject: listenInviteSubject(artist.name, listen.title),
          }
        );
        await ctx.prisma.listenLink.update({
          where: { id: link.id },
          data: { emailedAt: new Date() },
        });
      }
      return { id: link.id, url };
    }),

  revokeLink: ownerProcedure
    .input(z.object({ artistSlug, id: objectId, revoked: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const r = await ctx.prisma.listenLink.updateMany({
        where: { id: input.id, artistId: artist.id },
        data: { revokedAt: input.revoked ? new Date() : null },
      });
      if (!r.count) throw new TRPCError({ code: "NOT_FOUND" });
      return { ok: true };
    }),
});
