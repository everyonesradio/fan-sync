// ** Third-Party Imports
import { randomBytes } from "crypto";

import type { PrismaClient } from "@prisma/client";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";
import { LoginEmail, loginSubject } from "@/server/emails/login";
import { hashToken } from "@/server/security/tokens";
import { EmailService } from "@/server/services/email";

export const LOGIN_MINUTES = 20;

const base = () => env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");

/**
 * Emails a one-time sign-in link if the address belongs to an artist team.
 * Returns nothing either way, so the form can't be used to probe who's a client.
 */
export async function requestLogin(prisma: PrismaClient, email: string) {
  const artists = await prisma.artist.findMany({
    where: { ownerEmails: { has: email } },
    select: { name: true },
  });
  if (!artists.length) return;

  const token = randomBytes(32).toString("base64url");
  await prisma.loginToken.create({
    data: {
      email,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + LOGIN_MINUTES * 60_000),
    },
  });
  // The token rides in the fragment, so it never reaches logs or referrers.
  const url = `${base()}/dashboard/verify#t=${token}`;
  await EmailService.sendElement(
    LoginEmail({
      url,
      artistNames: artists.map((a) => a.name),
      minutes: LOGIN_MINUTES,
    }),
    { to: email, subject: loginSubject }
  );
}

/** Spends a sign-in token. Returns the email it was for, or null. */
export async function consumeLogin(prisma: PrismaClient, token: string) {
  const row = await prisma.loginToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  // Conditional update: two tabs racing on one link can't both sign in.
  const spent = await prisma.loginToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return spent.count === 1 ? row.email : null;
}
