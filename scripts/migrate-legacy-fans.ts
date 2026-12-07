/**
 * One-off: attach pre-rebuild licenses (the SGaWD demo) to an Artist row,
 * give them license numbers in signup order, and copy anthem fields for stats.
 *
 *   DATABASE_URL=… npm run migrate:legacy -- --dry-run
 *   DATABASE_URL=… npm run migrate:legacy
 *
 * Legacy rows keep their stored date of birth; the fan can delete it with
 * their license. Legacy fans have no edit token: they use /lost to get one.
 *
 * Photos move from Firebase to Vercel Blob through the same cleanup as new
 * uploads (EXIF stripped), so deleting a license deletes its photo too. Once
 * this has run, the Firebase bucket can be emptied and the project retired.
 */
import { PrismaClient } from "@prisma/client";

import { ensureArtist } from "@/server/services/artists";
import { EVENT_TYPES, recordEvent } from "@/server/services/history";
import { copyPhotoFromUrl, looksLikeOwnPhoto } from "@/server/services/storage";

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
    let moved = 0;
    for (const fan of legacy) {
      n++;
      let photo: { url: string; path: string } | null = null;
      if (
        fan.profilePicture &&
        !looksLikeOwnPhoto(fan.profilePicture, fan.photoPath ?? "")
      ) {
        try {
          photo = await copyPhotoFromUrl(fan.profilePicture);
          moved++;
        } catch (error) {
          console.error(`photo copy failed for ${fan.uuid}`, error);
        }
      }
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
          ...(photo
            ? { profilePicture: photo.url, photoPath: photo.path }
            : {}),
        },
      });
      await recordEvent(prisma, {
        fanId: fan.id,
        artistId: artist.id,
        type: "license",
        label: EVENT_TYPES.license,
        at: fan.timestamp ?? undefined,
      });
    }
    await prisma.artist.update({
      where: { id: artist.id },
      data: { licenseCount: n },
    });
    console.log(`Numbered ${legacy.length} licenses, SGaWD count is now ${n}.`);
    console.log(`Moved ${moved} photos to Vercel Blob.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
