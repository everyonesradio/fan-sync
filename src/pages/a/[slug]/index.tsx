/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { cardVars } from "@/components/license";
import { LicenseGrid } from "@/components/LicenseGrid";
import Meta from "@/components/Meta";
import { ReleaseStrip } from "@/components/ReleaseStrip";
import { Page } from "@/components/shell/Layout";
import { formatFollowers } from "@/lib/slug";
import { loadArtist } from "@/server/loaders";
import type { PublicArtist } from "@/server/services/artists";
import { api } from "@/utils/trpc";

export const getServerSideProps: GetServerSideProps<{
  artist: PublicArtist;
}> = async ({ params, res }) => {
  const artist = await loadArtist(String(params?.slug));
  if (!artist) return { notFound: true };
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=600"
  );
  return { props: { artist } };
};

const ArtistPage = ({
  artist,
}: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const demo = artist.slug === "demo";
  const stats = api.artists.stats.useQuery(
    { artistId: artist.id },
    { enabled: !demo }
  );
  const list = api.explore.list.useInfiniteQuery(
    { artistSlug: artist.slug },
    { enabled: !demo, getNextPageParam: (p) => p.nextCursor }
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = stats.data?.total ?? artist.licenseCount;

  return (
    <Page>
      <Meta
        title={`${artist.name} fan licenses`}
        description={`${total.toLocaleString()} fans have a ${artist.name} license. Make yours.`}
        path={`/a/${artist.slug}`}
      />
      <section
        className='relative isolate overflow-hidden'
        style={cardVars(artist.theme)}
      >
        <div className='absolute inset-0 -z-10'>
          {/* Spotify photo as a duotone in the artist's accent. Full-bleed on
              phones; a right-hand panel on wide screens, where a 640px portrait
              stretched edge to edge turns to mush. */}
          {artist.imageUrl && (
            <div className='absolute inset-y-0 right-0 w-full bg-card-accent md:w-[55%] lg:w-[48%]'>
              <img
                src={artist.imageUrl}
                alt=''
                className='h-full w-full object-cover object-[center_25%] opacity-90 mix-blend-multiply contrast-125 grayscale'
              />
              <div className='absolute inset-0 hidden bg-gradient-to-r from-void via-void/40 to-transparent md:block' />
            </div>
          )}
          <div className='absolute inset-0 bg-gradient-to-r from-void/80 via-void/30 to-transparent md:hidden' />
          <div className='absolute inset-0 bg-gradient-to-t from-void via-void/20 to-transparent' />
        </div>
        <div className='mx-auto flex max-w-6xl flex-col gap-6 px-5 pb-10 pt-24 sm:px-8 sm:pt-40'>
          <span className='type-label w-fit rounded-full border border-bone/60 px-3 py-1'>
            {artist.claimed ? "Official page" : "Unofficial · fan-made"}
          </span>
          <h1 className='type-display break-words text-[18vw] sm:text-9xl'>
            {artist.name}
          </h1>
          <div className='flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-sm'>
            <span>
              <strong className='text-xl text-bone'>
                {total.toLocaleString()}
              </strong>{" "}
              <span className='text-bone/70'>licenses</span>
            </span>
            <span>
              <strong className='text-xl text-bone'>
                {formatFollowers(artist.followers)}
              </strong>{" "}
              <span className='text-bone/70'>Spotify followers</span>
            </span>
          </div>
          <div className='flex flex-wrap gap-3'>
            <Link
              href={`/a/${artist.slug}/new`}
              className='btn h-12 bg-card-accent px-6 text-card-ink'
            >
              Make your license
            </Link>
            {!artist.claimed && (
              <Link
                href={`/artists?artist=${artist.slug}`}
                className='btn-ghost h-12 bg-void/40 backdrop-blur'
              >
                Are you {artist.name}? Claim this page
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className='mx-auto grid max-w-6xl gap-4 px-5 sm:px-8 md:grid-cols-2'>
        <div className='panel p-6'>
          <p className='type-label text-ash'>Top anthems</p>
          <ol className='mt-4 space-y-3'>
            {(stats.data?.topAnthems ?? []).map((a, i) => (
              <li key={a.id} className='flex items-baseline gap-3'>
                <span className='font-mono text-sm text-ash'>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className='flex-1 truncate font-semibold'>{a.name}</span>
                <span className='font-mono text-sm text-ash'>{a.count}</span>
              </li>
            ))}
            {!stats.isLoading && !stats.data?.topAnthems.length && (
              <li className='text-ash'>No anthems picked yet. Be the first.</li>
            )}
          </ol>
        </div>
        <div className='panel p-6'>
          <p className='type-label text-ash'>Where fans are</p>
          <ul className='mt-4 flex flex-wrap gap-2'>
            {(stats.data?.cities ?? []).map((c) => (
              <li
                key={c.city}
                className='rounded-full border border-graphite px-3 py-1 text-sm'
              >
                {c.city} <span className='font-mono text-ash'>{c.count}</span>
              </li>
            ))}
          </ul>
          {!stats.isLoading && !stats.data?.cities.length && (
            <p className='mt-4 text-ash'>
              Cities show up once a few fans share one.
            </p>
          )}
        </div>
      </section>

      {!demo && (
        <ReleaseStrip
          artistSlug={artist.slug}
          title='Releases'
          className='mx-auto mt-12 max-w-6xl px-5 sm:px-8'
        />
      )}

      <section className='mx-auto mt-12 max-w-6xl px-5 sm:px-8'>
        <h2 className='type-display mb-6 text-4xl'>Fans on explore</h2>
        {items.length > 0 ? (
          <LicenseGrid items={items} showArtist={false} />
        ) : (
          <p className='text-ash'>
            {list.isLoading && !demo
              ? "Loading…"
              : "Nobody has made their license public yet."}
          </p>
        )}
        {list.hasNextPage && (
          <button
            type='button'
            className='btn-ghost mx-auto mt-10 flex'
            onClick={() => void list.fetchNextPage()}
            disabled={list.isFetchingNextPage}
          >
            More fans
          </button>
        )}
      </section>
    </Page>
  );
};

export default ArtistPage;
