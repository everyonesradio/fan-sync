// ** Third-Party Imports
import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { rateLimit } from "@/server/security/rate-limit";
import { verifyEditToken } from "@/server/security/tokens";
import {
  isPast,
  publicShow,
  setStub,
  stubStats,
  syncShows,
} from "@/server/services/stubs";
import { ownedArtist, workspaceFan } from "@/server/services/workspace";
import { SetlistUnavailable, setlistfm } from "@/server/setlistfm/client";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const licenseId = z.string().regex(/^[A-Z]{3}\d{8}$/);
const token = z.string().min(20).max(64);
const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const artistSlug = z.string().min(1).max(80);

async function fanByToken(db: PrismaClient, id: string, editToken: string) {
  const fan = await db.fan.findUnique({ where: { uuid: id } });
  if (!fan || !verifyEditToken(editToken, fan.editTokenHash)) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "That edit link isn't valid. Ask for a new one.",
    });
  }
  const { artistId } = fan;
  if (!artistId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "No artist on this license.",
    });
  }
  return { ...fan, artistId };
}

const unavailable = (error: unknown) => {
  if (error instanceof SetlistUnavailable) {
    return new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "We couldn't reach setlist.fm. Try again in a minute.",
    });
  }
  return error;
};

export const stubsRouter = createTRPCRouter({
  /** The stub wall on a public license. */
  forLicense: publicProcedure
    .input(z.object({ id: licenseId }))
    .query(async ({ ctx, input }) => {
      const fan = await ctx.prisma.fan.findUnique({
        where: { uuid: input.id },
        select: { id: true, hidden: true },
      });
      if (!fan || fan.hidden) return { stubs: [], stats: stubStats([]) };
      const stubs = await ctx.prisma.stub.findMany({
        where: { fanId: fan.id },
        include: { show: true },
      });
      const shows = stubs
        .map((s) => s.show)
        .sort((a, b) => b.date.getTime() - a.date.getTime());
      const verifiedFor = (showId: string) => {
        const stub = stubs.find((x) => x.showId === showId);
        if (!stub) throw new Error(`No stub for show ${showId}`);
        return stub.verified;
      };
      return {
        stubs: shows.map((s) => ({
          ...publicShow(s),
          verified: verifiedFor(s.id),
        })),
        stats: stubStats(shows),
      };
    }),

  /** Past shows a fan can claim, from their manage link. */
  shows: publicProcedure
    .input(z.object({ id: licenseId, token }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const [shows, mine] = await Promise.all([
        ctx.prisma.show.findMany({
          where: { artistId: fan.artistId, date: { lte: new Date() } },
          orderBy: { date: "desc" },
          take: 200,
        }),
        ctx.prisma.stub.findMany({
          where: { fanId: fan.id },
          select: { showId: true },
        }),
      ]);
      const claimed = new Set(mine.map((s) => s.showId));
      return shows.map((s) => ({
        ...publicShow(s),
        claimed: claimed.has(s.id),
      }));
    }),

  /** "I was there", or undo it. */
  set: publicProcedure
    .input(
      z.object({ id: licenseId, token, showId: objectId, claimed: z.boolean() })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const show = await ctx.prisma.show.findUnique({
        where: { id: input.showId },
      });
      if (show?.artistId !== fan.artistId || !isPast(show)) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "That show isn't here.",
        });
      }
      await setStub(ctx.prisma, fan, show, input.claimed);
      return { ok: true };
    }),

  // ---- Artist dashboard ----

  /** Find the artist on setlist.fm to link their MusicBrainz id. */
  findArtist: ownerProcedure
    .input(z.object({ artistSlug, name: z.string().trim().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      await ownedArtist(ctx.prisma, ctx.viewer, input.artistSlug);
      await rateLimit("dashboard", ctx.ipHash);
      try {
        return await setlistfm.searchArtists(input.name);
      } catch (error) {
        throw unavailable(error);
      }
    }),

  /** Link (or unlink) the MusicBrainz id, then pull shows straight away. */
  link: ownerProcedure
    .input(z.object({ artistSlug, mbid: z.string().uuid().nullable() }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const updated = await ctx.prisma.artist.update({
        where: { id: artist.id },
        data: { mbid: input.mbid, showsSyncedAt: null },
      });
      if (!input.mbid) return { added: 0, total: 0 };
      try {
        return await syncShows(ctx.prisma, updated);
      } catch (error) {
        throw unavailable(error);
      }
    }),

  sync: ownerProcedure
    .input(z.object({ artistSlug }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      await rateLimit("login", `sync-${artist.id}`);
      try {
        return await syncShows(ctx.prisma, artist);
      } catch (error) {
        throw unavailable(error);
      }
    }),

  /** Shows with how many fans claimed each, and the fans at the most shows. */
  overview: ownerProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      await rateLimit("dashboard", ctx.ipHash);
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const [shows, stubs] = await Promise.all([
        ctx.prisma.show.findMany({
          where: { artistId: artist.id, date: { lte: new Date() } },
          orderBy: { date: "desc" },
          take: 200,
        }),
        ctx.prisma.stub.findMany({
          where: { artistId: artist.id },
          select: { fanId: true },
        }),
      ]);
      const perFan = new Map<string, number>();
      for (const s of stubs)
        perFan.set(s.fanId, (perFan.get(s.fanId) ?? 0) + 1);
      const topIds = [...perFan.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
      const topFans = await ctx.prisma.fan.findMany({
        where: { id: { in: topIds.map(([id]) => id) } },
      });
      return {
        linked: !!artist.mbid,
        mbid: artist.mbid,
        syncedAt: artist.showsSyncedAt?.toISOString() ?? null,
        stubs: stubs.length,
        shows: shows.map((s) => ({ ...publicShow(s), stubCount: s.stubCount })),
        topFans: topIds.flatMap(([id, shows]) => {
          const f = topFans.find((x) => x.id === id);
          return f ? [{ ...workspaceFan(f), shows }] : [];
        }),
      };
    }),

  /** Who claimed one show. Contact details only for fans who opted in. */
  showFans: ownerProcedure
    .input(z.object({ artistSlug, showId: objectId }))
    .query(async ({ ctx, input }) => {
      await rateLimit("dashboard", ctx.ipHash);
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const stubs = await ctx.prisma.stub.findMany({
        where: { artistId: artist.id, showId: input.showId },
        include: { fan: true },
        orderBy: { createdAt: "asc" },
      });
      return stubs.map((s) => ({
        ...workspaceFan(s.fan),
        verified: s.verified,
      }));
    }),
});
