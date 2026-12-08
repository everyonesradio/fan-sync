// ** Third-Party Imports
import { handleSchedule } from "@vercel/schedules";

// ** Custom Components, Hooks, Utils, etc.
import { sendPerkUnlockEmails } from "@/server/services/circle";

import prisma from "@lib/prisma";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Private: only Vercel's scheduler calls it. Hourly, so a presale that opens
 * at 10:00 reaches members by 10:25.
 */
export const POST = handleSchedule(async (metadata) => {
  const result = await sendPerkUnlockEmails(prisma);
  console.info("perk-unlocks", metadata.executionId, result);
});
