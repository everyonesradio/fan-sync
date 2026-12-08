// ** React/Next.js Imports
import type { NextApiRequest, NextApiResponse } from "next";

// ** Third-Party Imports
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

// ** Custom Components, Hooks, Utils, etc.
import { getIdentity } from "@/server/auth/identity";
import {
  AUDIO_TYPES,
  MAX_TRACK_BYTES,
  privateToken,
  trackPrefix,
} from "@/server/services/listens";
import { ownedArtist } from "@/server/services/workspace";

import prisma from "@lib/prisma";

/**
 * Hands the browser a one-off token to upload a track straight to the private
 * Blob store: audio is too big to pass through a function. Only a team member
 * of the listen's artist gets one, and only for that listen's folder.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") return res.status(405).end();
  const viewer = getIdentity(req);
  if (!viewer) return res.status(401).json({ error: "Sign in first." });

  try {
    const result = await handleUpload({
      body: req.body as HandleUploadBody,
      request: req,
      token: privateToken(),
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const { artistSlug, listenId } = JSON.parse(clientPayload ?? "{}") as {
          artistSlug?: string;
          listenId?: string;
        };
        if (!artistSlug || !listenId) throw new Error("Missing listen.");
        const artist = await ownedArtist(prisma, viewer, artistSlug);
        const listen = await prisma.listen.findFirst({
          where: { id: listenId, artistId: artist.id },
        });
        if (!listen || !pathname.startsWith(trackPrefix(listen.id))) {
          throw new Error("Not your listen.");
        }
        return {
          allowedContentTypes: AUDIO_TYPES,
          maximumSizeInBytes: MAX_TRACK_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 15 * 60_000,
        };
      },
    });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({ error: (error as Error).message });
  }
}
