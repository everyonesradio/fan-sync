import type { CardTheme } from "@/lib/color";

export type CardAnthem = {
  name: string;
  albumName: string;
  imageUrl: string | null;
  releaseDate: string;
  albumType: string;
};

/** Everything the card can show. All optional: the builder fills it in as you go. */
export type CardData = {
  id?: string;
  number?: number | null;
  artist: {
    name: string;
    imageUrl: string | null;
    claimed: boolean;
    theme: CardTheme;
  };
  photoUrl?: string | null;
  name?: string;
  username?: string;
  city?: string;
  anthem?: CardAnthem | null;
  signaturePath?: string | null;
  signatureImage?: string | null;
  issuedAt?: string | null;
};

export type CardRegion = "photo" | "identity" | "anthem" | "signature";
