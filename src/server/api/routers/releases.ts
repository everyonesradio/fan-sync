// ** Third-Party Imports
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import {
  isOut,
  RELEASE_KINDS,
  SERVICE_KEYS,
  zonedDate,
  zonedMidnight,
} from "@/lib/releases";
import { slugify } from "@/lib/slug";
import { rateLimit } from "@/server/security/rate-limit";
import { verifySignature } from "@/server/security/tokens";
import { lookupRelease } from "@/server/services/release-lookup";
import { publicRelease, signUp } from "@/server/services/releases";
import { deletePhoto, isOwnPhoto } from "@/server/services/storage";
import { ownedArtist } from "@/server/services/workspace";

// ** Local Imports
import { createTRPCRouter, ownerProcedure, publicProcedure } from "../trpc";

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const artistSlug = z.string().min(1).max(80);
const timezone = z
  .string()
  .max(64)
  .refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Pick a real time zone");

const releaseInput = z.object({
  title: z.string().trim().min(1).max(120),
  kind: z.enum(RELEASE_KINDS),
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone,
  cover: z
    .object({ url: z.string().url(), path: z.string().max(200).optional() })
    .nullable(),
  upc: z.string().max(20).nullish(),
  spotifyId: z.string().max(40).nullish(),
  links: z
    .array(
      z.object({
        service: z.enum(SERVICE_KEYS),
        url: z
          .string()
          .trim()
          .url()
          .refine((u) => u.startsWith("https://"), "Use an https link"),
      })
    )
    .max(SERVICE_KEYS.length),
});

/** Spotify covers are fine as-is; anything else must be an image we stored. */
async function coverOk(cover: { url: string; path?: string } | null) {
  if (!cover) return true;
  if (new URL(cover.url).hostname === "i.scdn.co") return true;
  return !!cover.path && (await isOwnPhoto(cover.url, cover.path));
}

export const releasesRouter = createTRPCRouter({
  /** The public release page. */
  get: publicProcedure
    .input(z.object({ artistSlug, slug: z.string().max(80) }))
    .query(async ({ ctx, input }) => {
      const artist = await ctx.prisma.artist.findUnique({
        where: { slug: input.artistSlug },
      });
      const release = artist
        ? await ctx.prisma.release.findFirst({
            where: { artistId: artist.id, slug: input.slug },
          })
        : null;
      if (!artist || !release) throw new TRPCError({ code: "NOT_FOUND" });
      return publicRelease(release, artist);
    }),

  /** Upcoming releases and the last 90 days, for artist and license pages. */
  forArtist: publicProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      const artist = await ctx.prisma.artist.findUnique({
        where: { slug: input.artistSlug },
      });
      if (!artist) return [];
      const rows = await ctx.prisma.release.findMany({
        where: {
          artistId: artist.id,
          releaseAt: { gte: new Date(Date.now() - 90 * 86_400_000) },
        },
        orderBy: { releaseAt: "desc" },
        take: 6,
      });
      return rows.map((r) => publicRelease(r));
    }),

  signUp: publicProcedure
    .input(
      z.object({
        releaseId: objectId,
        email: z.string().trim().toLowerCase().email().max(200),
        honeypot: z.string().max(200).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("signup", ctx.ipHash);
      if (input.honeypot) return { ok: true, hasLicense: false };
      const release = await ctx.prisma.release.findUnique({
        where: { id: input.releaseId },
      });
      if (!release) throw new TRPCError({ code: "NOT_FOUND" });
      if (isOut(release.releaseAt)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "It's already out. Listen below.",
        });
      }
      const { hasLicense } = await signUp(ctx.prisma, release, input.email);
      return { ok: true, hasLicense };
    }),

  unsubscribe: publicProcedure
    .input(z.object({ signupId: objectId, key: z.string().max(64) }))
    .mutation(async ({ ctx, input }) => {
      if (!verifySignature("release-signup", input.signupId, input.key)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That link isn't valid.",
        });
      }
      await ctx.prisma.releaseSignup.deleteMany({
        where: { id: input.signupId },
      });
      return { ok: true };
    }),

  // ---- Artist dashboard ----

  /** Paste a Spotify album link or a UPC; we fill in what we can find. */
  lookup: ownerProcedure
    .input(z.object({ artistSlug, query: z.string().trim().min(3).max(200) }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("catalog", ctx.ipHash);
      await ownedArtist(ctx.prisma, ctx.viewer, input.artistSlug);
      const found = await lookupRelease(input.query);
      if (!found) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message:
            "Couldn't find that one. Check the link or UPC, or fill it in by hand.",
        });
      }
      return found;
    }),

  list: ownerProcedure
    .input(z.object({ artistSlug }))
    .query(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const rows = await ctx.prisma.release.findMany({
        where: { artistId: artist.id },
        orderBy: { releaseAt: "desc" },
        include: { clicks: true, _count: { select: { signups: true } } },
      });
      return rows.map((r) => ({
        ...publicRelease(r),
        releaseDate: zonedDate(r.releaseAt, r.timezone),
        upc: r.upc,
        spotifyId: r.spotifyId,
        linkUrls: r.links,
        signups: r._count.signups,
        emailedAt: r.emailedAt?.toISOString() ?? null,
        clicks: Object.fromEntries(r.clicks.map((c) => [c.service, c.count])),
      }));
    }),

  save: ownerProcedure
    .input(releaseInput.extend({ artistSlug, id: objectId.optional() }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      if (!(await coverOk(input.cover))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Upload the cover again.",
        });
      }
      const data = {
        title: input.title,
        kind: input.kind,
        releaseAt: zonedMidnight(input.releaseDate, input.timezone),
        timezone: input.timezone,
        coverUrl: input.cover?.url ?? null,
        coverPath: input.cover?.path ?? null,
        upc: input.upc ?? null,
        spotifyId: input.spotifyId ?? null,
        links: input.links,
      };

      if (input.id) {
        const existing = await ctx.prisma.release.findFirst({
          where: { id: input.id, artistId: artist.id },
        });
        if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
        if (existing.coverPath && existing.coverUrl !== data.coverUrl) {
          await deletePhoto(existing.coverUrl!, existing.coverPath);
        }
        const moved = existing.releaseAt.getTime() !== data.releaseAt.getTime();
        const updated = await ctx.prisma.release.update({
          where: { id: existing.id },
          // Moving the date to the future re-arms the release-day email.
          data: {
            ...data,
            ...(moved && !isOut(data.releaseAt) ? { emailedAt: null } : {}),
          },
        });
        return publicRelease(updated, artist);
      }

      const base = slugify(input.title);
      let slug = base;
      for (
        let i = 2;
        await ctx.prisma.release.findFirst({
          where: { artistId: artist.id, slug },
        });
        i++
      ) {
        slug = `${base}-${i}`;
      }
      const created = await ctx.prisma.release.create({
        data: { ...data, artistId: artist.id, slug },
      });
      return publicRelease(created, artist);
    }),

  remove: ownerProcedure
    .input(z.object({ artistSlug, id: objectId }))
    .mutation(async ({ ctx, input }) => {
      const artist = await ownedArtist(
        ctx.prisma,
        ctx.viewer,
        input.artistSlug
      );
      const release = await ctx.prisma.release.findFirst({
        where: { id: input.id, artistId: artist.id },
      });
      if (!release) throw new TRPCError({ code: "NOT_FOUND" });
      if (release.coverPath)
        await deletePhoto(release.coverUrl!, release.coverPath);
      await ctx.prisma.releaseSignup.deleteMany({
        where: { releaseId: release.id },
      });
      await ctx.prisma.releaseClick.deleteMany({
        where: { releaseId: release.id },
      });
      await ctx.prisma.release.delete({ where: { id: release.id } });
      return { ok: true };
    }),
});
