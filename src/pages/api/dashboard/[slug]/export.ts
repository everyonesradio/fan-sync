// ** React/Next.js Imports
import type { NextApiRequest, NextApiResponse } from "next";

// ** Custom Components, Hooks, Utils, etc.
import { clientIp } from "@/server/api/trpc";
import { readSession } from "@/server/auth/session";
import { rateLimit } from "@/server/security/rate-limit";
import { hashIp } from "@/server/security/tokens";
import { exportFansCsv, ownedArtist } from "@/server/services/workspace";
import prisma from "@lib/prisma";

/** CSV of opted-in fans, for a signed-in member of the artist's team. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") return res.status(405).end();
  const email = readSession(req.cookies.fs_artist);
  if (!email) return res.status(401).json({ error: "Sign in first." });

  try {
    await rateLimit("dashboard", hashIp(clientIp(req.headers)));
    const artist = await ownedArtist(prisma, email, String(req.query.slug));
    const csv = await exportFansCsv(prisma, artist);
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${artist.slug}-fans-${date}.csv"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    // BOM so Excel reads names with accents correctly.
    return res.status(200).send(`﻿${csv}`);
  } catch {
    return res
      .status(404)
      .json({ error: "That artist isn't on your account." });
  }
}
