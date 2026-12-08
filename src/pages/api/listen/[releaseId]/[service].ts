// ** React/Next.js Imports
import type { NextApiRequest, NextApiResponse } from "next";

// ** Custom Components, Hooks, Utils, etc.
import { clientIp } from "@/server/api/trpc";
import { rateLimit } from "@/server/security/rate-limit";
import { hashIp } from "@/server/security/tokens";

import prisma from "@lib/prisma";

/** Counts a listen-link click per service, then sends the fan on. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const id = String(req.query.releaseId);
  const service = String(req.query.service);
  if (!/^[a-f0-9]{24}$/.test(id)) return res.status(404).end();

  const release = await prisma.release.findUnique({ where: { id } });
  const link = release?.links.find((l) => l.service === service);
  if (!release || !link) return res.status(404).end();

  try {
    // Over the limit still redirects; it just doesn't count.
    await rateLimit("listen", hashIp(clientIp(req.headers)));
    await prisma.releaseClick.upsert({
      where: { releaseId_service: { releaseId: id, service } },
      create: { releaseId: id, service, count: 1 },
      update: { count: { increment: 1 } },
    });
  } catch {
    // Counting never blocks listening.
  }
  res.setHeader("Cache-Control", "no-store");
  return res.redirect(302, link.url);
}
