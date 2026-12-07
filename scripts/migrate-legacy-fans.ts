/**
 * One-off: attach pre-rebuild licenses (the SGaWD demo) to an Artist row,
 * give them license numbers in signup order, and copy anthem fields for stats.
 *
 *   DATABASE_URL=… npm run migrate:legacy -- --dry-run
 *   DATABASE_URL=… npm run migrate:legacy
 *
 * Legacy rows keep their stored date of birth; the fan can delete it with
 * their license. Legacy fans have no edit token: they use /lost to get one.
 */
import { PrismaClient } from "@prisma/client";

import { ensureArtist } from "@/server/services/artists";

/** The artist row (name, Spotify photo, theme) comes from Spotify, like any other. */
const SGAWD_SPOTIFY_ID = "4ufHiOJK9tL0y3QfNwGJ6l";
const dry = process.argv.includes("--dry-run");

async function main() {
  const prisma = new PrismaClient();
  try {
    const artist =
      (await prisma.artist.findUnique({
        where: { spotifyId: SGAWD_SPOTIFY_ID },
      })) ?? (dry ? null : await ensureArtist(SGAWD_SPOTIFY_ID));

    const legacy = await prisma.fan.findMany({
      where: { OR: [{ artistId: null }, { artistId: { isSet: false } }] },
      orderBy: { id: "asc" },
    });
    console.log(`${legacy.length} legacy licenses${dry ? " (dry run)" : ""}`);
    if (dry || !artist) return;

    let n = artist.licenseCount;
    for (const fan of legacy) {
      n++;
      await prisma.fan.update({
        where: { id: fan.id },
        data: {
          artistId: artist.id,
          licenseNumber: n,
          email: fan.email.trim().toLowerCase(),
          anthemId: fan.anthem?.id ?? null,
          anthemName: fan.anthem?.name ?? null,
          isPublic: false,
          hidden: false,
          reportCount: 0,
          marketingOptIn: false,
        },
      });
    }
    await prisma.artist.update({
      where: { id: artist.id },
      data: { licenseCount: n },
    });
    console.log(`Numbered ${legacy.length} licenses, SGaWD count is now ${n}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
