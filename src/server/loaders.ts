// ** Custom Components, Hooks, Utils, etc.
import { DEMO_ARTIST } from "@/fixtures/demo";
import prisma from "@lib/prisma";

import {
  publicArtist,
  refreshArtist,
  type PublicArtist,
} from "./services/artists";

export const demoAllowed = () =>
  process.env.NODE_ENV !== "production" || process.env.FANSYNC_DEMO === "1";

export async function loadArtist(slug: string): Promise<PublicArtist | null> {
  if (slug === "demo" && demoAllowed()) return DEMO_ARTIST;
  const artist = await prisma.artist.findUnique({ where: { slug } });
  return artist ? publicArtist(await refreshArtist(artist)) : null;
}
