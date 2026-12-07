/**
 * This is where all the tRPC server stuff is created and plugged in. The pieces you will
 * need to use are documented accordingly near the end.
 */

// ** Third-Party Imports
import { initTRPC, TRPCError } from "@trpc/server";
import type { CreateNextContextOptions } from "@trpc/server/adapters/next";
import superjson from "superjson";
import { ZodError } from "zod";

// ** Custom Components, Hooks, Utils, etc.
import { readCookie, readSession, SESSION_COOKIE } from "@/server/auth/session";
import { hashIp } from "@/server/security/tokens";
import prisma from "@lib/prisma";

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * @see https://trpc.io/docs/context
 */
export const clientIp = (
  headers: Record<string, string | string[] | undefined>
) => {
  const forwarded = headers["x-forwarded-for"];
  const first = Array.isArray(forwarded)
    ? forwarded[0]
    : forwarded?.split(",")[0];
  const real = headers["x-real-ip"];
  return (first ?? (Array.isArray(real) ? real[0] : real) ?? "unknown").trim();
};

export const createTRPCContext = async (opts: CreateNextContextOptions) => {
  const ip = clientIp(opts.req.headers);

  const country = opts.req.headers["x-vercel-ip-country"];

  return {
    prisma,
    ip,
    ipHash: hashIp(ip),
    /** Two-letter country from Vercel's edge, used for the EU/UK age floor. */
    country: typeof country === "string" ? country : null,
    /** Signed-in artist team member, from the session cookie. */
    ownerEmail: readSession(
      readCookie(opts.req.headers.cookie, SESSION_COOKIE)
    ),
    setCookie: (cookie: string) => opts.res.setHeader("Set-Cookie", cookie),
    secure: process.env.NODE_ENV === "production",
  } as Context;
};

export type Context = {
  prisma: typeof prisma;
  ip: string;
  ipHash: string;
  country: string | null;
  ownerEmail?: string | null;
  setCookie?: (cookie: string) => void;
  secure?: boolean;
};

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer. We also parse
 * ZodErrors so that you get type-safety on the frontend if your procedure fails due to validation
 * errors on the backend.
 */

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

/**
 * Create a server-side caller.
 *
 * @see https://trpc.io/docs/server/server-side-calls
 */
export const createCallerFactory = t.createCallerFactory;

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/server/api/routers" directory.
 */

/**
 * This is how you create new routers and sub-routers in your tRPC API.
 *
 * @see https://trpc.io/docs/router
 */
export const createTRPCRouter = t.router;

/**
 * Middleware for timing procedure execution and adding an artificial delay in development.
 *
 * You can remove this if you don't like it, but it can help catch unwanted waterfalls by simulating
 * network latency that would occur in production but not in local development.
 */
const timingMiddleware = t.middleware(async ({ next, path }) => {
  const start = Date.now();

  if (t._config.isDev) {
    // artificial delay in dev
    const waitMs = Math.floor(Math.random() * 400) + 100;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  const result = await next();

  if (t._config.isDev)
    console.log(`[TRPC] ${path} took ${Date.now() - start}ms`);

  return result;
});

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = t.procedure.use(timingMiddleware);

/** Signed-in artist team member. Which artists they may touch is checked per call. */
export const ownerProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!ctx.ownerEmail) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in to your artist dashboard.",
    });
  }
  return next({ ctx: { ...ctx, ownerEmail: ctx.ownerEmail } });
});
