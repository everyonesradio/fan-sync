// ** React/Next.js Imports
import type { NextApiRequest, NextApiResponse } from "next";

// ** Custom Components, Hooks, Utils, etc.
import { verifySignature } from "@/server/security/tokens";

import prisma from "@lib/prisma";

/** RFC 8058 one-click removal from a release-day list. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") return res.status(405).end();
  const id = String(req.query.s ?? "");
  const key = String(req.query.k ?? "");
  if (
    !/^[a-f0-9]{24}$/.test(id) ||
    !verifySignature("release-signup", id, key)
  ) {
    return res.status(400).json({ ok: false });
  }
  await prisma.releaseSignup.deleteMany({ where: { id } });
  return res.status(200).json({ ok: true });
}
