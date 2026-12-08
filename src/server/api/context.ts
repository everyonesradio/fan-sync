// ** Custom Components, Hooks, Utils, etc.
import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";

import { artistsRouter } from "./routers/artists";
import { circleRouter } from "./routers/circle";
import { dashboardRouter } from "./routers/dashboard";
import { exploreRouter, moderationRouter } from "./routers/explore";
import { licensesRouter } from "./routers/licenses";
import { listensRouter } from "./routers/listens";
import { releasesRouter } from "./routers/releases";
import { stubsRouter } from "./routers/stubs";
import { waitlistRouter } from "./routers/waitlist";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  artists: artistsRouter,
  dashboard: dashboardRouter,
  licenses: licensesRouter,
  listens: listensRouter,
  circle: circleRouter,
  releases: releasesRouter,
  stubs: stubsRouter,
  explore: exploreRouter,
  moderation: moderationRouter,
  waitlist: waitlistRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
