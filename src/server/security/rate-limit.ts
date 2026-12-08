// ** Third-Party Imports
import { TRPCError } from "@trpc/server";

// ** Custom Components, Hooks, Utils, etc.
import prisma from "@lib/prisma";

export type Limit = { limit: number; windowSec: number };

/** Per-IP limits for each action. Generous for people, tight for scripts. */
export const LIMITS = {
  search: { limit: 60, windowSec: 60 },
  catalog: { limit: 30, windowSec: 60 },
  ensureArtist: { limit: 20, windowSec: 60 * 10 },
  upload: { limit: 10, windowSec: 60 * 10 },
  create: { limit: 5, windowSec: 60 * 60 },
  manage: { limit: 30, windowSec: 60 * 10 },
  report: { limit: 10, windowSec: 60 * 60 },
  waitlist: { limit: 5, windowSec: 60 * 60 },
  preview: { limit: 60, windowSec: 60 },
  login: { limit: 5, windowSec: 60 * 15 },
  signup: { limit: 10, windowSec: 60 * 60 },
  listen: { limit: 60, windowSec: 60 },
  dashboard: { limit: 120, windowSec: 60 },
} satisfies Record<string, Limit>;

export type LimitName = keyof typeof LIMITS;

/** In-memory fallback for tests and local dev without a database. */
const memory = new Map<string, { count: number; resetAt: number }>();

export function hitMemory(
  key: string,
  { limit, windowSec }: Limit,
  now = Date.now()
) {
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { ok: true, remaining: limit - 1 };
  }
  entry.count++;
  return {
    ok: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
  };
}

/**
 * Fixed-window counter in Mongo, shared by every serverless instance.
 * Not perfectly atomic at the window edge, which is fine for abuse control.
 */
async function hitMongo(key: string, { limit, windowSec }: Limit) {
  const now = new Date();
  const existing = await prisma.rateLimit.findUnique({ where: { key } });

  if (!existing || existing.resetAt <= now) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: {
        key,
        count: 1,
        resetAt: new Date(now.getTime() + windowSec * 1000),
      },
      update: { count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) },
    });
    return { ok: true, remaining: limit - 1 };
  }

  const updated = await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return {
    ok: updated.count <= limit,
    remaining: Math.max(0, limit - updated.count),
  };
}

export async function rateLimit(name: LimitName, ipHash: string) {
  const key = `${name}:${ipHash}`;
  const config = LIMITS[name];
  let result: { ok: boolean; remaining: number };

  try {
    result =
      process.env.NODE_ENV === "test"
        ? hitMemory(key, config)
        : await hitMongo(key, config);
  } catch (error) {
    // If the store is down, fall back to per-instance limits rather than open the gates.
    console.error("rate limit store failed", error);
    result = hitMemory(key, config);
  }

  if (!result.ok) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Slow down a little and try again in a few minutes.",
    });
  }
}
