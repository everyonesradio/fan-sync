// ** Third-Party Imports
import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { METRIC_KEYS, perkState, qualifies } from "@/lib/circle";
import { rateLimit } from "@/server/security/rate-limit";
import { verifyEditToken } from "@/server/security/tokens";
import {
  artistStats,
  claimPerk,
  fanStats,
  memberTierIds,
  membership,
  PerkUnavailable,
} from "@/server/services/circle";
import { ownedArtist, workspaceFan } from "@/server/services/workspace";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const artistSlug = z.string().min(1).max(80);
const licenseId = z.string().regex(/^[A-Z]{3}\d{8}$/);
const editToken = z.string().min(20).max(64);
const MAX_CODES = 5000;

const rule = z.object({
  metric: z.enum(METRIC_KEYS as [string, ...string[]]),
  min: z.number().int().min(1).max(10_000),
});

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

/** Lines from a pasted list: one code per line or comma, trimmed, no repeats. */
export const parseCodes = (text: string) => [
  ...new Set(
    text
      .split(/[\n,]/)
      .map((c) => c.trim())
      .filter((c) => c && c.length <= 64)
  ),
];

export const circleRouter = createTRPCRouter({
  // ---- Fans ----

  /** The fan's Inner Circle: tiers, progress and perks. Edit link only. */
  mine: publicProcedure
    .input(z.object({ id: licenseId, token: editToken }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      return membership(ctx.prisma, fan);
    }),

  claim: publicProcedure
    .input(z.object({ id: licenseId, token: editToken, perkId: objectId }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await fanByToken(ctx.prisma, input.id, input.token);
      const perk = await ctx.prisma.perk.findFirst({
        where: { id: input.perkId, artistId: fan.artistId },
      });
      if (!perk) throw new TRPCError({ code: "NOT_FOUND" });
      try {
        const c = await claimPerk(ctx.prisma, perk, fan);
        return { code: c.code, url: perk.kind === "drop" ? perk.url : null };
      } catch (error) {
        if (error instanceof PerkUnavailable) {
          throw new TRPCError({ code: "FORBIDDEN", message: error.message });
        }
        throw error;
      }
    }),

  /** Tier names for the public license. Nothing about perks. */
  badges: publicProcedure
    .input(z.object({ id: licenseId }))
    .query(async ({ ctx, input }) => {
      await rateLimit("preview", ctx.ipHash);
      const fan = await ctx.prisma.fan.findUnique({
        where: { uuid: input.id },
        select: { id: true, artistId: true, timestamp: true, hidden: true },
      });
      if (!fan?.artistId || fan.hidden) return [];
      const tiers = await ctx.prisma.tier.findMany({
        where: { artistId: fan.artistId },
        orderBy: { position: "asc" },
      });
      if (!tiers.length) return [];
      const stats = await fanStats(ctx.prisma, fan, fan.artistId);
      return tiers.filter((t) => qualifies(t, stats)).map((t) => t.name);
    }),

  // ---- Artist dashboard ----

  overview: ownerProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const [tiers, perks, stats] = await Promise.all([
        ctx.prisma.tier.findMany({
          where: { artistId: artist.id },
          orderBy: { position: "asc" },
        }),
        ctx.prisma.perk.findMany({
          where: { artistId: artist.id },
          include: {
            _count: { select: { claims: true, codes: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        artistStats(ctx.prisma, artist.id),
      ]);
      const left = await ctx.prisma.perkCode.groupBy({
        by: ["perkId"],
        where: {
          perkId: { in: perks.map((p) => p.id) },
          OR: [{ fanId: null }, { fanId: { isSet: false } }],
        },
        _count: { _all: true },
      });
      const counts = new Map(tiers.map((t) => [t.id, 0]));
      for (const s of stats.values()) {
        for (const id of memberTierIds(tiers, s)) {
          counts.set(id, (counts.get(id) ?? 0) + 1);
        }
      }
      return {
        fans: stats.size,
        tiers: tiers.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          match: t.match as "any" | "all",
          rules: t.rules,
          members: counts.get(t.id) ?? 0,
        })),
        perks: perks.map((p) => ({
          id: p.id,
          kind: p.kind as "presale" | "drop",
          title: p.title,
          description: p.description,
          tierIds: p.tierIds,
          code: p.code,
          url: p.url,
          uniqueCodes: p._count.codes,
          codesLeft: left.find((l) => l.perkId === p.id)?._count._all ?? 0,
          claims: p._count.claims,
          state: perkState(p),
          availableAt: p.availableAt?.toISOString() ?? null,
          endsAt: p.endsAt?.toISOString() ?? null,
          notifiedAt: p.notifiedAt?.toISOString() ?? null,
        })),
      };
    }),

  saveTier: ownerProcedure
    .input(
      z.object({
        artistSlug,
        id: objectId.optional(),
        name: z.string().trim().min(1).max(60),
        description: z.string().trim().max(300).nullable(),
        match: z.enum(["any", "all"]),
        rules: z.array(rule).max(4),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const data = {
        name: input.name,
        description: input.description || null,
        match: input.match,
        rules: input.rules,
      };
      if (input.id) {
        const r = await ctx.prisma.tier.updateMany({
          where: { id: input.id, artistId: artist.id },
          data,
        });
        if (!r.count) throw new TRPCError({ code: "NOT_FOUND" });
        return { id: input.id };
      }
      const position = await ctx.prisma.tier.count({
        where: { artistId: artist.id },
      });
      const t = await ctx.prisma.tier.create({
        data: { ...data, artistId: artist.id, position },
      });
      return { id: t.id };
    }),

  removeTier: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const tier = await ctx.prisma.tier.findFirst({
        where: { id: input.id, artistId: artist.id },
      });
      if (!tier) throw new TRPCError({ code: "NOT_FOUND" });
      // Drop it from perks and listens so nothing points at a missing tier.
      const [perks, listens] = await Promise.all([
        ctx.prisma.perk.findMany({
          where: { artistId: artist.id, tierIds: { has: tier.id } },
        }),
        ctx.prisma.listen.findMany({
          where: { artistId: artist.id, tierIds: { has: tier.id } },
        }),
      ]);
      for (const p of perks) {
        await ctx.prisma.perk.update({
          where: { id: p.id },
          data: { tierIds: p.tierIds.filter((t) => t !== tier.id) },
        });
      }
      for (const l of listens) {
        await ctx.prisma.listen.update({
          where: { id: l.id },
          data: { tierIds: l.tierIds.filter((t) => t !== tier.id) },
        });
      }
      await ctx.prisma.tier.delete({ where: { id: tier.id } });
      return { ok: true };
    }),

  savePerk: ownerProcedure
    .input(
      z.object({
        artistSlug,
        id: objectId.optional(),
        kind: z.enum(["presale", "drop"]),
        title: z.string().trim().min(1).max(100),
        description: z.string().trim().max(500).nullable(),
        tierIds: z.array(objectId).min(1).max(10),
        code: z.string().trim().max(64).nullable(),
        /** Unique codes, one per line. Added to any already uploaded. */
        codes: z.string().max(400_000).nullable(),
        url: z.string().trim().url().max(2000).nullable(),
        availableAt: z.string().datetime().nullable(),
        endsAt: z.string().datetime().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const tiers = await ctx.prisma.tier.count({
        where: { artistId: artist.id, id: { in: input.tierIds } },
      });
      if (tiers !== input.tierIds.length) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Pick a tier." });
      }
      const codes = parseCodes(input.codes ?? "");
      if (codes.length > MAX_CODES) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Up to ${MAX_CODES} codes at a time.`,
        });
      }
      if (input.kind === "drop" && !input.url) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Add the link fans get.",
        });
      }
      if (input.url && !input.url.startsWith("https://")) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Use a link that starts with https://",
        });
      }
      const availableAt = input.availableAt
        ? new Date(input.availableAt)
        : null;
      const endsAt = input.endsAt ? new Date(input.endsAt) : null;
      if (availableAt && endsAt && endsAt <= availableAt) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The end has to come after it opens.",
        });
      }
      const data = {
        kind: input.kind,
        title: input.title,
        description: input.description || null,
        tierIds: input.tierIds,
        code: input.kind === "presale" ? input.code || null : null,
        url: input.kind === "drop" ? input.url : null,
        availableAt,
        endsAt,
      };
      let id = input.id;
      if (id) {
        const r = await ctx.prisma.perk.updateMany({
          where: { id, artistId: artist.id },
          data,
        });
        if (!r.count) throw new TRPCError({ code: "NOT_FOUND" });
      } else {
        if (input.kind === "presale" && !data.code && !codes.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Add a code, or a list of unique codes.",
          });
        }
        id = (
          await ctx.prisma.perk.create({
            data: { ...data, artistId: artist.id },
          })
        ).id;
      }
      if (input.kind === "presale" && codes.length) {
        const existing = await ctx.prisma.perkCode.findMany({
          where: { perkId: id, code: { in: codes } },
          select: { code: true },
        });
        const have = new Set(existing.map((c) => c.code));
        const fresh = codes.filter((c) => !have.has(c));
        if (fresh.length) {
          await ctx.prisma.perkCode.createMany({
            data: fresh.map((code) => ({ perkId: id, code })),
          });
        }
      }
      return { id };
    }),

  removePerk: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const r = await ctx.prisma.perk.deleteMany({
        where: { id: input.id, artistId: artist.id },
      });
      if (!r.count) throw new TRPCError({ code: "NOT_FOUND" });
      return { ok: true };
    }),

  /** Who's in a tier. Name and email only for fans who opted in. */
  members: ownerProcedure
    .input(z.object({ artistSlug, tierId: objectId }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const tier = await ctx.prisma.tier.findFirst({
        where: { id: input.tierId, artistId: artist.id },
      });
      if (!tier) throw new TRPCError({ code: "NOT_FOUND" });
      const stats = await artistStats(ctx.prisma, artist.id);
      const ids = [...stats]
        .filter(([, s]) => qualifies(tier, s))
        .map(([id]) => id);
      const fans = await ctx.prisma.fan.findMany({
        where: { id: { in: ids } },
        orderBy: { licenseNumber: "asc" },
        take: 500,
      });
      return {
        total: ids.length,
        fans: fans.map((f) => ({
          ...workspaceFan(f),
          stats: stats.get(f.id)!,
        })),
      };
    }),
});
