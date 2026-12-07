// ** Third-Party Imports
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, themeFromAccent } from "@/lib/color";
import { consumeLogin, requestLogin } from "@/server/auth/login";
import {
  clearSessionCookie,
  createSession,
  sessionCookie,
} from "@/server/auth/session";
import { rateLimit } from "@/server/security/rate-limit";
import { publicEvent } from "@/server/services/history";
import { deletePhoto, isOwnPhoto } from "@/server/services/storage";
import {
  artistImage,
  ownedArtist,
  weeklyCounts,
  workspaceFan,
} from "@/server/services/workspace";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const email = z.string().trim().toLowerCase().email().max(200);
const slug = z.string().min(1).max(80);
const PAGE = 50;

export const dashboardRouter = createTRPCRouter({
  /** Always answers the same, so the form can't tell who's a client. */
  requestLogin: publicProcedure
    .input(z.object({ email }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("login", ctx.ipHash);
      try {
        await requestLogin(ctx.prisma, input.email);
      } catch (error) {
        console.error("login request failed", error);
      }
      return { ok: true };
    }),

  verifyLogin: publicProcedure
    .input(z.object({ token: z.string().min(20).max(100) }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("login", ctx.ipHash);
      const signedIn = await consumeLogin(ctx.prisma, input.token);
      if (!signedIn) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message:
            "That link has expired or was already used. Ask for a new one.",
        });
      }
      ctx.setCookie?.(sessionCookie(createSession(signedIn), !!ctx.secure));
      return { ok: true };
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.setCookie?.(clearSessionCookie());
    return { ok: true };
  }),

  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.ownerEmail) return null;
    const artists = await ctx.prisma.artist.findMany({
      where: { ownerEmails: { has: ctx.ownerEmail } },
      orderBy: { name: "asc" },
    });
    return {
      email: ctx.ownerEmail,
      artists: artists.map((a) => ({
        slug: a.slug,
        name: a.name,
        imageUrl: artistImage(a),
        licenseCount: a.licenseCount,
      })),
    };
  }),

  overview: ownerProcedure
    .input(z.object({ slug }))
    .query(async ({ ctx, input }) => {
      await rateLimit("dashboard", ctx.ipHash);
      const artist = await ownedArtist(ctx.prisma, ctx.ownerEmail, input.slug);
      const base = { artistId: artist.id };
      const since = new Date(Date.now() - 12 * 7 * 86_400_000);
      const [total, optedIn, onExplore, recent] = await Promise.all([
        ctx.prisma.fan.count({ where: base }),
        ctx.prisma.fan.count({ where: { ...base, artistOptIn: true } }),
        ctx.prisma.fan.count({
          where: { ...base, isPublic: true, hidden: false },
        }),
        ctx.prisma.fan.findMany({
          where: { ...base, timestamp: { gte: since } },
          select: { timestamp: true },
        }),
      ]);
      return {
        artist: {
          slug: artist.slug,
          name: artist.name,
          claimed: artist.claimed,
          imageUrl: artistImage(artist),
          spotifyImageUrl: artist.imageUrl,
          headerImageUrl: artist.headerImageUrl,
          theme: artist.theme ?? HOUSE_THEME,
          owners: artist.ownerEmails,
        },
        totals: { total, optedIn, onExplore },
        weekly: weeklyCounts(
          recent.flatMap((f) => (f.timestamp ? [f.timestamp] : []))
        ),
      };
    }),

  fans: ownerProcedure
    .input(
      z.object({
        slug,
        q: z.string().trim().max(80).optional(),
        optedIn: z.boolean().optional(),
        cursor: z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .nullish(),
      })
    )
    .query(async ({ ctx, input }) => {
      await rateLimit("dashboard", ctx.ipHash);
      const artist = await ownedArtist(ctx.prisma, ctx.ownerEmail, input.slug);
      const where: Prisma.FanWhereInput = { artistId: artist.id };
      if (input.optedIn) where.artistOptIn = true;
      if (input.q) {
        const contains = { contains: input.q, mode: "insensitive" as const };
        // Name and email are only searchable for fans who opted in, the same
        // rule as showing them.
        where.OR = [
          { username: contains },
          { location: contains },
          { uuid: input.q.toUpperCase() },
          { artistOptIn: true, fullname: contains },
          { artistOptIn: true, email: contains },
        ];
      }
      const rows = await ctx.prisma.fan.findMany({
        where,
        orderBy: { id: "desc" },
        take: PAGE + 1,
        ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
        include: { _count: { select: { events: true } } },
      });
      const more = rows.length > PAGE;
      const page = more ? rows.slice(0, PAGE) : rows;
      return {
        items: page.map((f) => workspaceFan(f, f._count.events)),
        nextCursor: more ? page[page.length - 1].id : null,
      };
    }),

  fan: ownerProcedure
    .input(z.object({ slug, licenseId: z.string().regex(/^[A-Z]{3}\d{8}$/) }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(ctx.prisma, ctx.ownerEmail, input.slug);
      const fan = await ctx.prisma.fan.findFirst({
        where: { uuid: input.licenseId, artistId: artist.id },
        include: { events: { orderBy: { createdAt: "desc" } } },
      });
      if (!fan) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        ...workspaceFan(fan, fan.events.length),
        history: fan.events.map(publicEvent),
      };
    }),

  /** Claimed artists set their own look. Ink and paper follow from the accent. */
  updateBranding: ownerProcedure
    .input(
      z.object({
        slug,
        accent: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .optional(),
        header: z
          .object({ url: z.string().url(), path: z.string().max(200) })
          .nullable()
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(ctx.prisma, ctx.ownerEmail, input.slug);
      const data: Prisma.ArtistUpdateInput = {};
      if (input.accent) data.theme = themeFromAccent(input.accent);
      if (input.header !== undefined) {
        if (
          input.header &&
          !(await isOwnPhoto(input.header.url, input.header.path))
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Upload the image again.",
          });
        }
        if (artist.headerImageUrl) {
          await deletePhoto(artist.headerImageUrl, artist.headerImagePath);
        }
        data.headerImageUrl = input.header?.url ?? null;
        data.headerImagePath = input.header?.path ?? null;
      }
      const updated = await ctx.prisma.artist.update({
        where: { id: artist.id },
        data,
      });
      return {
        theme: updated.theme ?? HOUSE_THEME,
        imageUrl: artistImage(updated),
      };
    }),

  /** Teammates sign in with their own email. Nobody can remove the last owner. */
  setOwner: ownerProcedure
    .input(z.object({ slug, email, add: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(ctx.prisma, ctx.ownerEmail, input.slug);
      const owners = new Set(artist.ownerEmails);
      if (input.add) owners.add(input.email);
      else owners.delete(input.email);
      if (owners.size === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Add someone else before removing the last owner.",
        });
      }
      const updated = await ctx.prisma.artist.update({
        where: { id: artist.id },
        data: { ownerEmails: [...owners] },
      });
      return { owners: updated.ownerEmails };
    }),
});
