// ** Third-Party Imports
import { handleSchedule } from "@vercel/schedules";

// ** Custom Components, Hooks, Utils, etc.
import { sendReleaseDayEmails } from "@/server/services/releases";

import prisma from "@lib/prisma";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Private: only Vercel's scheduler can call it (see `schedules` in vercel.json).
 * Hourly, so a release at midnight in Lagos and one in Los Angeles both get
 * their email within the hour.
 */
export const POST = handleSchedule(async (metadata) => {
  const result = await sendReleaseDayEmails(prisma);
  console.info("release-day", metadata.executionId, result);
});
