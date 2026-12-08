// ** Third-Party Imports
import type { Artist, PrismaClient, Release } from "@prisma/client";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { HOUSE_THEME } from "@/lib/color";
import { isOut, serviceLabel } from "@/lib/releases";
import {
  ReleaseDayEmail,
  releaseDaySubject,
} from "@/server/emails/release-day";
import { sign } from "@/server/security/tokens";
import { EmailService } from "@/server/services/email";
import { recordEvent } from "@/server/services/history";

const base = () => env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");

export const releaseLinks = {
  page: (artistSlug: string, slug: string) =>
    `${base()}/a/${artistSlug}/r/${slug}`,
  /** Counts the click, then redirects. */
  listen: (releaseId: string, service: string) =>
    `${base()}/api/listen/${releaseId}/${service}`,
  unsubscribe: (signupId: string) =>
    `${base()}/unsubscribe/release?s=${signupId}&k=${sign("release-signup", signupId)}`,
  unsubscribeOneClick: (signupId: string) =>
    `${base()}/api/release-unsubscribe?s=${signupId}&k=${sign("release-signup", signupId)}`,
};

/** What anyone may see. Never signups or click counts. */
export function publicRelease(r: Release, artist?: Artist | null) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    kind: r.kind,
    coverUrl: r.coverUrl,
    releaseAt: r.releaseAt.toISOString(),
    timezone: r.timezone,
    out: isOut(r.releaseAt),
    links: r.links.map((l) => ({
      service: l.service,
      label: serviceLabel(l.service),
    })),
    artist: artist
      ? {
          slug: artist.slug,
          name: artist.name,
          claimed: artist.claimed,
          imageUrl: artist.headerImageUrl ?? artist.imageUrl,
          theme: artist.theme ?? HOUSE_THEME,
        }
      : null,
  };
}

export type PublicRelease = ReturnType<typeof publicRelease>;

export const presaveLabel = (title: string) => `Signed up for ${title}`;

/**
 * "Tell me when it's out." If the email has a license with this artist, the
 * sign-up joins that fan's history. Idempotent per email.
 */
export async function signUp(
  db: PrismaClient,
  release: Release,
  email: string
) {
  const fan = await db.fan.findFirst({
    where: { email, artistId: release.artistId },
    select: { id: true },
  });
  const existing = await db.releaseSignup.findFirst({
    where: { releaseId: release.id, email },
  });
  if (!existing) {
    await db.releaseSignup.create({
      data: { releaseId: release.id, email, fanId: fan?.id ?? null },
    });
  }
  if (fan) {
    await recordEvent(db, {
      fanId: fan.id,
      artistId: release.artistId,
      type: "presave",
      label: presaveLabel(release.title),
      refId: release.id,
    });
  }
  return { hasLicense: !!fan };
}

/** Releases that came out within this window still get their email after an outage. */
const CATCH_UP_MS = 3 * 86_400_000;

/**
 * Sends release-day emails for everything that's out and not yet sent. Runs on
 * a schedule. Safe to run twice: each sign-up is marked as it's sent, and the
 * release is marked when its list is done.
 */
export async function sendReleaseDayEmails(db: PrismaClient, now = new Date()) {
  const due = await db.release.findMany({
    where: {
      emailedAt: null,
      releaseAt: { lte: now, gte: new Date(now.getTime() - CATCH_UP_MS) },
    },
    include: { artist: true },
  });
  let sent = 0;
  for (const release of due) {
    const signups = await db.releaseSignup.findMany({
      where: { releaseId: release.id, notifiedAt: null },
      take: 2000,
    });
    for (const s of signups) {
      // Claim the row first so a parallel run can't send it again.
      const claimed = await db.releaseSignup.updateMany({
        where: { id: s.id, notifiedAt: null },
        data: { notifiedAt: new Date() },
      });
      if (claimed.count !== 1) continue;
      await EmailService.sendElement(
        ReleaseDayEmail({
          artistName: release.artist.name,
          title: release.title,
          kind: release.kind,
          coverUrl: release.coverUrl,
          accent: (release.artist.theme ?? HOUSE_THEME).accent,
          pageUrl: releaseLinks.page(release.artist.slug, release.slug),
          links: release.links.map((l) => ({
            label: serviceLabel(l.service),
            url: releaseLinks.listen(release.id, l.service),
          })),
          unsubscribeUrl: releaseLinks.unsubscribe(s.id),
          postalAddress: env.MAIL_POSTAL_ADDRESS,
        }),
        {
          to: s.email,
          subject: releaseDaySubject(release.artist.name, release.title),
          headers: {
            "List-Unsubscribe": `<${releaseLinks.unsubscribeOneClick(s.id)}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      );
      sent++;
    }
    if (signups.length < 2000) {
      await db.release.update({
        where: { id: release.id },
        data: { emailedAt: new Date() },
      });
    }
  }
  return { releases: due.length, sent };
}
