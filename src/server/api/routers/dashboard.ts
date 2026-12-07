// ** Third-Party Imports
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, themeFromAccent } from "@/lib/color";
import { mockLoginEnabled } from "@/server/auth/identity";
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
  bindMemberships,
  memberWhere,
  ownedArtist,
  ROLES,
  teamOf,
  weeklyCounts,
  workspaceFan,
} from "@/server/services/workspace";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const email = z.string().trim().toLowerCase().email().max(200);
const slug = z.string().min(1).max(80);
const PAGE = 50;

export const dashboardRouter = createTRPCRouter({
  /** Which sign-in the login page should show. */
  auth: publicProcedure.query(() => ({
    provider: "mock" as const,
    enabled: mockLoginEnabled(),
  })),

  /**
   * Mock sign-in until Clerk: trusts the typed email. Off in production unless
   * MOCK_LOGIN=true, because anyone could type a team's address.
   */
  signIn: publicProcedure
    .input(z.object({ email }))
    .mutation(async ({ ctx, input }) => {
      if (!mockLoginEnabled()) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Artist sign-in isn't open on this site yet.",
        });
      }
      await rateLimit("login", ctx.ipHash);
      ctx.setCookie?.(sessionCookie(createSession(input.email), !!ctx.secure));
      return { ok: true };
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.setCookie?.(clearSessionCookie());
    return { ok: true };
  }),

  me: publicProcedure.query(async ({ ctx }) => {
    const viewer = ctx.viewer;
    if (!viewer) return null;
    const members = await ctx.prisma.artistMember.findMany({
      where: memberWhere(viewer),
      include: { artist: true },
    });
    await bindMemberships(ctx.prisma, viewer, members);
    const artists = members
      .map((m) => m.artist)
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      email: viewer.email,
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
      const artist = await ownedArtist(ctx.prisma, ctx.viewer, input.slug);
      const base = { artistId: artist.id };
      const since = new Date(Date.now() - 12 * 7 * 86_400_000);
      const [total, optedIn, onExplore, recent, team] = await Promise.all([
        ctx.prisma.fan.count({ where: base }),
        ctx.prisma.fan.count({ where: { ...base, artistOptIn: true } }),
        ctx.prisma.fan.count({
          where: { ...base, isPublic: true, hidden: false },
        }),
        ctx.prisma.fan.findMany({
          where: { ...base, timestamp: { gte: since } },
          select: { timestamp: true },
        }),
        teamOf(ctx.prisma, artist.id),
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
        },
        role: artist.role,
        team,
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
      const artist = await ownedArtist(ctx.prisma, ctx.viewer, input.slug);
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
      const artist = await ownedArtist(ctx.prisma, ctx.viewer, input.slug);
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
      const artist = await ownedArtist(ctx.prisma, ctx.viewer, input.slug);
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

  /**
   * Owners add or remove teammates by email; each signs in with their own
   * account. Nobody can remove the last owner.
   */
  setMember: ownerProcedure
    .input(
      z.object({
        slug,
        email,
        add: z.boolean(),
        role: z.enum(ROLES).default("member"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(ctx.prisma, ctx.viewer, input.slug);
      if (artist.role !== "owner") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only owners can change the team.",
        });
      }
      const where = {
        artistId_email: { artistId: artist.id, email: input.email },
      };
      if (input.add) {
        await ctx.prisma.artistMember.upsert({
          where,
          create: {
            artistId: artist.id,
            email: input.email,
            role: input.role,
            invitedBy: ctx.viewer.email,
            authUserId: null,
          },
          update: { role: input.role },
        });
      } else {
        const team = await teamOf(ctx.prisma, artist.id);
        const owners = team.filter((m) => m.role === "owner");
        if (owners.length === 1 && owners[0].email === input.email) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Make someone else an owner before removing the last one.",
          });
        }
        await ctx.prisma.artistMember.deleteMany({
          where: { artistId: artist.id, email: input.email },
        });
      }
      return { team: await teamOf(ctx.prisma, artist.id) };
    }),
});
