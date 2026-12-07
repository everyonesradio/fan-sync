// ** Third-Party Imports
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { rateLimit } from "@/server/security/rate-limit";
import {
  ensureArtist,
  publicArtist,
  searchArtists,
} from "@/server/services/artists";
import { getCatalog } from "@/server/services/catalog";
import { resolvePreview } from "@/server/services/previews";

// ** Local Imports
import { createTRPCRouter, publicProcedure } from "../trpc";

const spotifyId = z.string().regex(/^[A-Za-z0-9]{22}$/);

/** Cities show on artist pages only once this many fans share them. */
export const CITY_MIN_FANS = 3;

const byCount = <T extends { _count: { _all: number } }>(rows: T[]) =>
  [...rows].sort((a, b) => b._count._all - a._count._all);

export const artistsRouter = createTRPCRouter({
  search: publicProcedure
    .input(z.object({ q: z.string().trim().min(1).max(80) }))
    .query(async ({ ctx, input }) => {
      await rateLimit("search", ctx.ipHash);
      try {
        return await searchArtists(input.q);
      } catch (error) {
        console.error("artist search failed", error);
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message: "Search is down for a moment. Try again.",
        });
      }
    }),

  /** Called when a fan picks a search result. Creates the artist row on first pick. */
  ensure: publicProcedure
    .input(z.object({ spotifyId }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.artist.findUnique({
        where: { spotifyId: input.spotifyId },
      });
      if (existing) return { slug: existing.slug };
      await rateLimit("ensureArtist", ctx.ipHash);
      const artist = await ensureArtist(input.spotifyId);
      return { slug: artist.slug };
    }),

  bySlug: publicProcedure
    .input(z.object({ slug: z.string().max(80) }))
    .query(async ({ ctx, input }) => {
      const artist = await ctx.prisma.artist.findUnique({
        where: { slug: input.slug },
      });
      if (!artist)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No artist here yet.",
        });
      return publicArtist(artist);
    }),

  /** Aggregates only. Small city groups are hidden so no single fan stands out. */
  stats: publicProcedure
    .input(z.object({ artistId: z.string().regex(/^[a-f0-9]{24}$/) }))
    .query(async ({ ctx, input }) => {
      const where = { artistId: input.artistId, hidden: false };
      const [total, anthems, cities] = await Promise.all([
        ctx.prisma.fan.count({ where }),
        ctx.prisma.fan.groupBy({
          by: ["anthemId", "anthemName"],
          where: { ...where, anthemId: { not: null } },
          _count: { _all: true },
        }),
        ctx.prisma.fan.groupBy({
          by: ["location"],
          where,
          _count: { _all: true },
        }),
      ]);

      return {
        total,
        // Sorted here: Prisma's groupBy orderBy on _count isn't reliable on MongoDB.
        topAnthems: byCount(anthems)
          .slice(0, 5)
          .map((a) => ({
            id: a.anthemId!,
            name: a.anthemName ?? "",
            count: a._count._all,
          })),
        cities: byCount(cities)
          .filter((c) => c._count._all >= CITY_MIN_FANS)
          .slice(0, 8)
          .map((c) => ({ city: c.location, count: c._count._all })),
      };
    }),

  catalog: publicProcedure
    .input(z.object({ artistId: z.string().regex(/^[a-f0-9]{24}$/) }))
    .query(async ({ ctx, input }) => {
      await rateLimit("catalog", ctx.ipHash);
      const artist = await ctx.prisma.artist.findUnique({
        where: { id: input.artistId },
        select: { id: true, spotifyId: true },
      });
      if (!artist) throw new TRPCError({ code: "NOT_FOUND" });
      return { items: await getCatalog(artist) };
    }),

  preview: publicProcedure
    .input(z.object({ trackId: spotifyId }))
    .query(async ({ ctx, input }) => {
      await rateLimit("preview", ctx.ipHash);
      return resolvePreview(input.trackId);
    }),
});
