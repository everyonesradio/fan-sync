// ** Third-Party Imports
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { safeEqual } from "@/server/security/tokens";
import { publicLicense } from "@/server/services/licenses";

// ** Local Imports
import { createTRPCRouter, publicProcedure } from "../trpc";

const PAGE = 24;

export const exploreRouter = createTRPCRouter({
  /** Only licenses their owners chose to show, and that we haven't hidden. */
  list: publicProcedure
    .input(
      z.object({
        artistSlug: z.string().max(80).optional(),
        anthemId: z.string().max(40).optional(),
        cursor: z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .nullish(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: Prisma.FanWhereInput = {
        isPublic: true,
        hidden: false,
        artistId: { not: null },
      };

      if (input.artistSlug) {
        const artist = await ctx.prisma.artist.findUnique({
          where: { slug: input.artistSlug },
        });
        if (!artist) return { items: [], nextCursor: null };
        where.artistId = artist.id;
      }
      if (input.anthemId) where.anthemId = input.anthemId;

      const rows = await ctx.prisma.fan.findMany({
        where,
        include: { artist: true },
        orderBy: { id: "desc" },
        take: PAGE + 1,
        ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
      });

      const more = rows.length > PAGE;
      const page = more ? rows.slice(0, PAGE) : rows;
      return {
        items: page.map((f) => publicLicense(f, f.artist)),
        nextCursor: more ? page[page.length - 1].id : null,
      };
    }),

  /** Artists with the most public licenses, for the filter row. */
  artists: publicProcedure.query(async ({ ctx }) => {
    return ctx.prisma.artist.findMany({
      where: { licenseCount: { gt: 0 } },
      orderBy: { licenseCount: "desc" },
      take: 20,
      select: { slug: true, name: true, imageUrl: true, licenseCount: true },
    });
  }),
});

const admin = z.object({ adminSecret: z.string().min(16) });

const assertAdmin = (secret: string) => {
  if (!env.ADMIN_SECRET || !safeEqual(secret, env.ADMIN_SECRET)) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
};

export const moderationRouter = createTRPCRouter({
  reports: publicProcedure.input(admin).query(async ({ ctx, input }) => {
    assertAdmin(input.adminSecret);
    return ctx.prisma.report.findMany({
      where: { resolved: false },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }),

  setHidden: publicProcedure
    .input(
      admin.extend({
        id: z.string(),
        hidden: z.boolean(),
        reason: z.string().max(200).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      assertAdmin(input.adminSecret);
      await ctx.prisma.fan.update({
        where: { uuid: input.id },
        data: {
          hidden: input.hidden,
          hiddenReason: input.hidden ? (input.reason ?? "moderator") : null,
        },
      });
      await ctx.prisma.report.updateMany({
        where: { fanUuid: input.id },
        data: { resolved: true },
      });
      return { ok: true };
    }),

  /**
   * Marks a page official and sets who can sign in to its dashboard. Run after
   * we've confirmed the artist or their team.
   */
  claim: publicProcedure
    .input(
      admin.extend({
        slug: z.string(),
        claimed: z.boolean(),
        ownerEmails: z
          .array(z.string().trim().toLowerCase().email())
          .max(20)
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      assertAdmin(input.adminSecret);
      const artist = await ctx.prisma.artist.update({
        where: { slug: input.slug },
        data: {
          claimed: input.claimed,
          claimedAt: input.claimed ? new Date() : null,
        },
      });
      if (!input.claimed) {
        await ctx.prisma.artistMember.deleteMany({
          where: { artistId: artist.id },
        });
      }
      for (const email of input.claimed ? (input.ownerEmails ?? []) : []) {
        await ctx.prisma.artistMember.upsert({
          where: { artistId_email: { artistId: artist.id, email } },
          create: {
            artistId: artist.id,
            email,
            role: "owner",
            authUserId: null,
          },
          update: { role: "owner" },
        });
      }
      return { ok: true };
    }),
});
