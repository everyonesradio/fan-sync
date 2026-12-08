// ** Third-Party Imports
import type { Artist, Fan } from "@prisma/client";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, withFinish } from "@/lib/color";

/**
 * What anyone with a license link, or anyone browsing explore, may see.
 * Never email, date of birth, full name, consent records or tokens.
 */
export function publicLicense(fan: Fan, artist?: Artist | null) {
  return {
    id: fan.uuid,
    number: fan.licenseNumber,
    username: fan.username,
    city: fan.location,
    photoUrl: fan.profilePicture,
    signaturePath: fan.signaturePath,
    /** Legacy PNG signature for licenses made before the rebuild. */
    signatureImage: fan.signaturePath ? null : fan.signature,
    anthem: fan.anthem
      ? {
          id: fan.anthem.id,
          name: fan.anthem.name,
          trackUrl: fan.anthem.track_url,
          albumName: fan.anthem.album_name,
          albumType: fan.anthem.album_type,
          releaseDate: fan.anthem.release_date,
          imageUrl: fan.anthem.images[0]?.url ?? null,
        }
      : null,
    issuedAt: (fan.timestamp ?? new Date(0)).toISOString(),
    isPublic: fan.isPublic,
    finish: fan.cardFinish === "matte" ? "matte" : "artist",
    artist: artist
      ? {
          slug: artist.slug,
          name: artist.name,
          imageUrl: artist.headerImageUrl ?? artist.imageUrl,
          claimed: artist.claimed,
          theme: withFinish(artist.theme ?? HOUSE_THEME, fan.cardFinish),
        }
      : null,
  };
}

export type PublicLicense = ReturnType<typeof publicLicense>;

/** What the owner sees on the manage page, after proving the edit token. */
export function ownerLicense(fan: Fan, artist?: Artist | null) {
  return {
    ...publicLicense(fan, artist),
    name: fan.fullname,
    email: maskEmail(fan.email),
    marketingOptIn: fan.marketingOptIn,
    artistOptIn: fan.artistOptIn,
  };
}

export function exportLicense(fan: Fan, artist?: Artist | null) {
  return {
    exportedAt: new Date().toISOString(),
    license: publicLicense(fan, artist),
    private: {
      name: fan.fullname,
      email: fan.email,
      dateOfBirth: fan.dob ?? null,
      ageCheckedAt: fan.ageCheckedAt,
      termsAcceptedAt: fan.termsAcceptedAt,
      marketingOptIn: fan.marketingOptIn,
      marketingConsentAt: fan.marketingAt,
      sharedWithArtist: fan.artistOptIn,
      sharedWithArtistAt: fan.artistOptInAt,
      showOnExplore: fan.isPublic,
    },
  };
}

export const maskEmail = (email: string) => {
  const [user = "", domain = ""] = email.split("@");
  return `${user.slice(0, 2)}${"•".repeat(Math.max(1, user.length - 2))}@${domain}`;
};
