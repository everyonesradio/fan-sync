// ** Third-Party Imports
import type { IncomingHttpHeaders } from "http";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

import { readCookie, readSession, SESSION_COOKIE } from "./session";

/**
 * The signed-in person, as the auth provider knows them. `id` is the
 * provider's user id: Clerk's `user_…` once it lands, `mock_<email>` until then.
 */
export type Identity = { id: string; email: string };

/**
 * Mock sign-in: type an email, you're in. No proof you own it, so it's on for
 * local and preview deployments only, unless MOCK_LOGIN=true opts production in.
 * Replaced by Clerk; see docs/adr/0004-artist-dashboard-members.md.
 */
export const mockLoginEnabled = () =>
  env.VERCEL_ENV !== "production" || env.MOCK_LOGIN === "true";

export const mockIdentity = (email: string): Identity => {
  const e = email.trim().toLowerCase();
  return { id: `mock_${e}`, email: e };
};

/**
 * Who is making this request. The one place a real provider plugs in: with
 * Clerk this becomes `getAuth(req)` plus the user's primary verified email.
 */
export function getIdentity(req: {
  headers: IncomingHttpHeaders;
}): Identity | null {
  if (!mockLoginEnabled()) return null;
  const email = readSession(readCookie(req.headers.cookie, SESSION_COOKIE));
  return email ? mockIdentity(email) : null;
}
