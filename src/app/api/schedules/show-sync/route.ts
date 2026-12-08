// ** Third-Party Imports
import { metric } from "@vercel/functions";
import { handleSchedule } from "@vercel/schedules";

// ** Custom Components, Hooks, Utils, etc.
import { syncStaleArtists } from "@/server/services/stubs";

import prisma from "@lib/prisma";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Private: daily refresh of past shows from setlist.fm (see vercel.json). */
export const POST = handleSchedule(async (metadata) => {
  const result = await syncStaleArtists(prisma);
  metric("shows.sync_artists", result.ok, { outcome: "ok" });
  if (result.failed)
    metric("shows.sync_artists", result.failed, { outcome: "error" });
  console.info("show-sync", metadata.executionId, result);
});
