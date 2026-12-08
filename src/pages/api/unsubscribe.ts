// ** React/Next.js Imports
import type { NextApiRequest, NextApiResponse } from "next";

// ** Custom Components, Hooks, Utils, etc.
import { verifySignature } from "@/server/security/tokens";

import prisma from "@lib/prisma";

/** RFC 8058 one-click unsubscribe (List-Unsubscribe-Post). Mail clients POST here. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") return res.status(405).end();
  const id = String(req.query.l ?? "");
  const sig = String(req.query.s ?? "");
  if (!/^[A-Z]{3}\d{8}$/.test(id) || !verifySignature("unsubscribe", id, sig)) {
    return res.status(400).json({ ok: false });
  }
  await prisma.fan.updateMany({
    where: { uuid: id },
    data: { marketingOptIn: false },
  });
  return res.status(200).json({ ok: true });
}
