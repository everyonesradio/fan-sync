// ** Custom Components, Hooks, Utils, etc.
import type { License } from "@/types/api";

import type { CardData } from "./types";

/** Public license (API shape) → what the card renders. */
export const fromLicense = (l: License): CardData => ({
  id: l.id,
  number: l.number,
  artist: {
    name: l.artist?.name ?? "Unknown artist",
    imageUrl: l.artist?.imageUrl ?? null,
    claimed: l.artist?.claimed ?? false,
    theme: l.artist!.theme,
  },
  photoUrl: l.photoUrl,
  username: l.username,
  city: l.city,
  anthem: l.anthem
    ? {
        name: l.anthem.name,
        albumName: l.anthem.albumName,
        imageUrl: l.anthem.imageUrl,
        releaseDate: l.anthem.releaseDate,
        albumType: l.anthem.albumType,
      }
    : null,
  signaturePath: l.signaturePath,
  signatureImage: l.signatureImage,
  issuedAt: l.issuedAt,
});
