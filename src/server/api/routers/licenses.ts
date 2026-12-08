// ** Third-Party Imports
import type { Artist, Fan, PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { checkAge } from "@/lib/age";
import { CARD_FINISHES, HOUSE_THEME } from "@/lib/color";
import { createLicenseInput, REPORT_REASONS } from "@/lib/license-schema";
import { presetUrl } from "@/lib/presets";
import { formatLicenseNumber } from "@/lib/slug";
import { WelcomeEmail, welcomeSubject } from "@/server/emails/welcome";
import { links } from "@/server/links";
import { looksAutomated, verifyTurnstile } from "@/server/security/bot";
import { rateLimit } from "@/server/security/rate-limit";
import {
  newEditToken,
  newLicenseId,
  verifyEditToken,
  verifySignature,
} from "@/server/security/tokens";
import { getCatalog } from "@/server/services/catalog";
import { EmailService } from "@/server/services/email";
import {
  EVENT_TYPES,
  publicEvent,
  recordEvent,
} from "@/server/services/history";
import {
  exportLicense,
  ownerLicense,
  publicLicense,
} from "@/server/services/licenses";
import { deletePhoto, isOwnPhoto } from "@/server/services/storage";

// ** Local Imports
import { createTRPCRouter, publicProcedure } from "../trpc";

const licenseId = z.string().regex(/^[A-Z]{3}\d{8}$/);
const token = z.string().min(20).max(64);

/** Distinct reporters before a license is hidden pending review. */
export const AUTO_HIDE_REPORTS = 3;

async function sendWelcome(fan: Fan, artist: Artist, editToken: string) {
  const number = formatLicenseNumber(fan.licenseNumber);
  try {
    await EmailService.sendElement(
      WelcomeEmail({
        firstName: fan.fullname.split(" ")[0] ?? "",
        username: fan.username,
        artistName: artist.name,
        number,
        anthem: fan.anthemName,
        claimed: artist.claimed,
        accent: (artist.theme ?? HOUSE_THEME).accent,
        licenseUrl: links.license(fan.uuid),
        imageUrl: links.image(fan.uuid, "square"),
        storyImageUrl: links.image(fan.uuid, "story"),
        manageUrl: links.manage(fan.uuid, editToken),
        unsubscribeUrl: links.unsubscribe(fan.uuid),
        privacyUrl: links.privacy(),
        postalAddress: env.MAIL_POSTAL_ADDRESS,
      }),
      {
        to: fan.email,
        subject: welcomeSubject(artist.name, number),
        headers: {
          "List-Unsubscribe": `<${links.unsubscribeOneClick(fan.uuid)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }
    );
  } catch (error) {
    // The license exists either way; the fan can ask for the link again.
    console.error("welcome email failed", error);
  }
}

async function ownedFan(prisma: PrismaClient, id: string, editToken: string) {
  const fan = await prisma.fan.findUnique({
    where: { uuid: id },
    include: { artist: true },
  });
  if (!fan || !verifyEditToken(editToken, fan.editTokenHash)) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "That edit link isn't valid. Ask for a new one.",
    });
  }
  return fan;
}

export const licensesRouter = createTRPCRouter({
  get: publicProcedure
    .input(z.object({ id: licenseId }))
    .query(async ({ ctx, input }) => {
      const fan = await ctx.prisma.fan.findUnique({
        where: { uuid: input.id },
        include: { artist: true },
      });
      if (!fan || fan.hidden)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "This license doesn't exist.",
        });
      return publicLicense(fan, fan.artist);
    }),

  create: publicProcedure
    .input(createLicenseInput)
    .mutation(async ({ ctx, input }) => {
      await rateLimit("create", ctx.ipHash);

      const bot = looksAutomated(input.bot);
      if (bot || !(await verifyTurnstile(input.bot.turnstileToken, ctx.ip))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Something went wrong. Refresh and try again.",
        });
      }

      const age = checkAge(input.birthDate, ctx.country);
      if (!age.ok) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            age.reason === "too-young"
              ? "You need to be older to make a license."
              : "Check your date of birth.",
        });
      }

      const photo =
        "preset" in input.photo
          ? { url: presetUrl(input.photo.preset), path: null }
          : input.photo;
      if (photo.path !== null && !(await isOwnPhoto(photo.url, photo.path))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Upload your photo again.",
        });
      }

      const artist = await ctx.prisma.artist.findUnique({
        where: { id: input.artistId },
      });
      if (!artist)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Pick an artist first.",
        });

      // Anthem details come from our cached catalog, never from the client.
      const anthem = (await getCatalog(artist)).find(
        (t) => t.id === input.anthem.id
      );
      if (!anthem)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Pick an anthem from the list.",
        });

      const duplicate = await ctx.prisma.fan.findFirst({
        where: { email: input.email, artistId: artist.id },
        select: { id: true },
      });
      if (duplicate) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `You already have a ${artist.name} license. We can email you the link again.`,
        });
      }

      const counter = await ctx.prisma.artist.update({
        where: { id: artist.id },
        data: { licenseCount: { increment: 1 } },
        select: { licenseCount: true },
      });

      const { token: editToken, hash } = newEditToken();
      const now = new Date();

      const fan = await ctx.prisma.fan.create({
        data: {
          uuid: newLicenseId(),
          artistId: artist.id,
          licenseNumber: counter.licenseCount,
          email: input.email,
          fullname: input.name,
          ageCheckedAt: now,
          termsAcceptedAt: now,
          marketingOptIn: input.marketingOptIn,
          marketingAt: input.marketingOptIn ? now : null,
          artistOptIn: artist.claimed && input.artistOptIn,
          artistOptInAt: artist.claimed && input.artistOptIn ? now : null,
          editTokenHash: hash,
          username: input.username,
          location: input.city,
          profilePicture: photo.url,
          photoPath: photo.path,
          signaturePath: input.signaturePath,
          anthem,
          anthemId: anthem.id,
          anthemName: anthem.name,
          isPublic: input.isPublic,
          cardFinish: input.finish,
          timestamp: now,
        },
      });

      await recordEvent(ctx.prisma, {
        fanId: fan.id,
        artistId: artist.id,
        type: "license",
        label: EVENT_TYPES.license,
        at: now,
      });
      await sendWelcome(fan, artist, editToken);

      return { id: fan.uuid, number: fan.licenseNumber, editToken };
    }),

  /** "I lost my link." Always answers the same way so emails can't be probed. */
  resendLink: publicProcedure
    .input(
      z.object({
        email: z.string().trim().toLowerCase().email(),
        artistSlug: z.string().max(80),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const artist = await ctx.prisma.artist.findUnique({
        where: { slug: input.artistSlug },
      });
      const fan = artist
        ? await ctx.prisma.fan.findFirst({
            where: { email: input.email, artistId: artist.id },
          })
        : null;
      if (fan && artist) {
        const { token: editToken, hash } = newEditToken();
        const updated = await ctx.prisma.fan.update({
          where: { id: fan.id },
          data: { editTokenHash: hash },
        });
        await sendWelcome(updated, artist, editToken);
      }
      return { ok: true };
    }),

  manage: publicProcedure
    .input(z.object({ id: licenseId, token }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await ownedFan(ctx.prisma, input.id, input.token);
      return { ...ownerLicense(fan, fan.artist), hidden: fan.hidden };
    }),

  /** The fan's own history with this artist. */
  history: publicProcedure
    .input(z.object({ id: licenseId, token }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await ownedFan(ctx.prisma, input.id, input.token);
      const events = await ctx.prisma.fanEvent.findMany({
        where: { fanId: fan.id },
        orderBy: { createdAt: "desc" },
      });
      return events.map(publicEvent);
    }),

  update: publicProcedure
    .input(
      z.object({
        id: licenseId,
        token,
        isPublic: z.boolean().optional(),
        marketingOptIn: z.boolean().optional(),
        artistOptIn: z.boolean().optional(),
        finish: z.enum(CARD_FINISHES).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await ownedFan(ctx.prisma, input.id, input.token);
      const updated = await ctx.prisma.fan.update({
        where: { id: fan.id },
        data: {
          isPublic: input.isPublic,
          cardFinish: input.finish,
          marketingOptIn: input.marketingOptIn,
          marketingAt: input.marketingOptIn ? new Date() : undefined,
          ...(input.artistOptIn !== undefined && fan.artist?.claimed
            ? {
                artistOptIn: input.artistOptIn,
                artistOptInAt: input.artistOptIn ? new Date() : null,
              }
            : {}),
        },
        include: { artist: true },
      });
      return ownerLicense(updated, updated.artist);
    }),

  export: publicProcedure
    .input(z.object({ id: licenseId, token }))
    .query(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await ownedFan(ctx.prisma, input.id, input.token);
      return exportLicense(fan, fan.artist);
    }),

  /** Deletes the record, the photo in storage and the signature (stored on the record). */
  delete: publicProcedure
    .input(z.object({ id: licenseId, token }))
    .mutation(async ({ ctx, input }) => {
      await rateLimit("manage", ctx.ipHash);
      const fan = await ownedFan(ctx.prisma, input.id, input.token);
      await deletePhoto(fan.profilePicture, fan.photoPath);
      await ctx.prisma.report.deleteMany({ where: { fanUuid: fan.uuid } });
      await ctx.prisma.fanEvent.deleteMany({ where: { fanId: fan.id } });
      const stubs = await ctx.prisma.stub.findMany({
        where: { fanId: fan.id },
      });
      for (const s of stubs) {
        await ctx.prisma.show.update({
          where: { id: s.showId },
          data: { stubCount: { decrement: 1 } },
        });
      }
      await ctx.prisma.stub.deleteMany({ where: { fanId: fan.id } });
      await ctx.prisma.fan.delete({ where: { id: fan.id } });
      return { ok: true };
    }),

  unsubscribe: publicProcedure
    .input(z.object({ id: licenseId, signature: z.string().max(64) }))
    .mutation(async ({ ctx, input }) => {
      if (!verifySignature("unsubscribe", input.id, input.signature)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "That unsubscribe link isn't valid.",
        });
      }
      await ctx.prisma.fan.updateMany({
        where: { uuid: input.id },
        data: { marketingOptIn: false },
      });
      return { ok: true };
    }),

  report: publicProcedure
    .input(
      z.object({
        id: licenseId,
        reason: z.enum(
          REPORT_REASONS.map((r) => r.value) as [string, ...string[]]
        ),
        note: z.string().trim().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit("report", ctx.ipHash);
      const fan = await ctx.prisma.fan.findUnique({
        where: { uuid: input.id },
      });
      if (!fan) return { ok: true };

      const already = await ctx.prisma.report.findFirst({
        where: { fanUuid: input.id, ipHash: ctx.ipHash },
      });
      if (already) return { ok: true };

      await ctx.prisma.report.create({
        data: {
          fanUuid: input.id,
          reason: input.reason,
          note: input.note,
          ipHash: ctx.ipHash,
        },
      });
      const updated = await ctx.prisma.fan.update({
        where: { id: fan.id },
        data: { reportCount: { increment: 1 } },
      });
      if (updated.reportCount >= AUTO_HIDE_REPORTS && !updated.hidden) {
        await ctx.prisma.fan.update({
          where: { id: fan.id },
          data: { hidden: true, hiddenReason: "auto: reports pending review" },
        });
      }
      return { ok: true };
    }),
});
