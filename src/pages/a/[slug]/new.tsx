// ** React/Next.js Imports
import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { Builder } from "@/components/builder/Builder";
import Meta from "@/components/Meta";
import { SiteHeader } from "@/components/shell/Layout";
import { DEMO_CATALOG } from "@/fixtures/demo";
import { loadArtist } from "@/server/loaders";
import type { PublicArtist } from "@/server/services/artists";

export const getServerSideProps: GetServerSideProps<{
  artist: PublicArtist;
}> = async ({ params }) => {
  const artist = await loadArtist(String(params?.slug));
  if (!artist) return { notFound: true };
  return { props: { artist } };
};

const NewLicense = ({
  artist,
}: InferGetServerSidePropsType<typeof getServerSideProps>) => (
  <div className='min-h-dvh'>
    <Meta
      title={`Make your ${artist.name} license`}
      path={`/a/${artist.slug}/new`}
    />
    <SiteHeader />
    <div className='mx-auto mb-4 flex max-w-6xl items-center gap-2 px-5 text-sm text-ash sm:px-8'>
      <Link href={`/a/${artist.slug}`} className='hover:text-bone'>
        {artist.name}
      </Link>
      <span>/</span>
      <span className='text-bone'>New license</span>
    </div>
    <Builder
      artist={artist}
      demoCatalog={artist.slug === "demo" ? DEMO_CATALOG : undefined}
    />
  </div>
);

export default NewLicense;
