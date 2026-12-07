import type { RouterInputs, RouterOutputs } from "@/utils/trpc";

export type LicensesRouterInputs = RouterInputs["licenses"];
export type LicensesRouterOutputs = RouterOutputs["licenses"];
export type ArtistsRouterOutputs = RouterOutputs["artists"];

export type License = LicensesRouterOutputs["get"];
export type OwnerLicense = LicensesRouterOutputs["manage"];
export type ArtistSearchResult = ArtistsRouterOutputs["search"][number];
export type PublicArtistData = ArtistsRouterOutputs["bySlug"];
