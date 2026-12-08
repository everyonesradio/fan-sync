/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import { useRouter } from "next/router";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { LicenseGrid } from "@/components/LicenseGrid";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

const Explore = () => {
  const router = useRouter();
  const artistSlug =
    typeof router.query.artist === "string" ? router.query.artist : undefined;
  const anthemId =
    typeof router.query.anthem === "string" ? router.query.anthem : undefined;

  const artists = api.explore.artists.useQuery();
  const selected = artists.data?.find((a) => a.slug === artistSlug);
  const artistRow = api.artists.bySlug.useQuery(
    { slug: artistSlug! },
    { enabled: !!artistSlug }
  );
  const stats = api.artists.stats.useQuery(
    { artistId: artistRow.data?.id ?? "" },
    { enabled: !!artistRow.data }
  );
  const list = api.explore.list.useInfiniteQuery(
    { artistSlug, anthemId },
    { enabled: router.isReady, getNextPageParam: (p) => p.nextCursor }
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  const setFilter = (next: { artist?: string; anthem?: string }) =>
    void router.push(
      {
        pathname: "/explore",
        query: Object.fromEntries(Object.entries(next).filter(([, v]) => v)),
      },
      undefined,
      { shallow: true, scroll: false }
    );

  const chip = (on: boolean) =>
    cn(
      "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors",
      on
        ? "border-volt bg-volt text-void"
        : "border-graphite text-bone/80 hover:border-ash"
    );

  return (
    <Page>
      <Meta
        title='Explore fan licenses'
        description='Fan licenses people chose to share, for every artist on FanSync.'
        path='/explore'
      />
      <div className='mx-auto max-w-6xl px-5 sm:px-8'>
        <h1 className='type-display text-6xl sm:text-8xl'>Explore</h1>
        <p className='mt-2 max-w-lg text-ash'>
          Licenses fans chose to show. Newest first.
        </p>

        <div className='scrollbar-hide -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0'>
          <button
            type='button'
            className={chip(!artistSlug)}
            onClick={() => setFilter({})}
          >
            All artists
          </button>
          {artists.data?.map((a) => (
            <button
              key={a.slug}
              type='button'
              className={chip(a.slug === artistSlug)}
              onClick={() => setFilter({ artist: a.slug })}
            >
              {a.imageUrl && (
                <img
                  src={a.imageUrl}
                  alt=''
                  className='h-5 w-5 rounded-full object-cover'
                />
              )}
              {a.name}
              <span className='font-mono text-xs opacity-60'>
                {a.licenseCount}
              </span>
            </button>
          ))}
        </div>

        {artistSlug && !!stats.data?.topAnthems.length && (
          <div className='mt-4'>
            <p className='type-label mb-2 text-ash'>
              Most picked anthems{selected ? ` for ${selected.name}` : ""}
            </p>
            <div className='scrollbar-hide -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0'>
              {stats.data.topAnthems.map((a) => (
                <button
                  key={a.id}
                  type='button'
                  className={chip(a.id === anthemId)}
                  onClick={() =>
                    setFilter({
                      artist: artistSlug,
                      anthem: a.id === anthemId ? undefined : a.id,
                    })
                  }
                >
                  {a.name}{" "}
                  <span className='font-mono text-xs opacity-60'>
                    {a.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className='mt-10'>
          {list.isPending ? (
            <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'>
              {Array.from({ length: 8 }, (_, i) => (
                <div
                  key={i}
                  className='aspect-[5/8] animate-pulse rounded-card bg-carbon'
                />
              ))}
            </div>
          ) : items.length ? (
            <LicenseGrid items={items} showArtist={!artistSlug} />
          ) : (
            <div className='panel p-10 text-center'>
              <p className='type-display text-4xl'>Nothing here yet</p>
              <p className='mt-2 text-ash'>
                Be the first fan to show your license.
              </p>
            </div>
          )}
          {list.hasNextPage && (
            <button
              type='button'
              className='btn-ghost mx-auto mt-10 flex'
              onClick={() => void list.fetchNextPage()}
              disabled={list.isFetchingNextPage}
            >
              Load more
            </button>
          )}
        </div>
      </div>
    </Page>
  );
};

export default Explore;
