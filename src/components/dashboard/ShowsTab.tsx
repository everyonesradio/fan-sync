// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { ChevronDown, Loader2, RefreshCw, Search } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { api, type RouterOutputs } from "@/utils/trpc";

import { Empty, Spinner, Stat } from "./Shell";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    timeZone: "UTC",
    dateStyle: "medium",
  });

export const ShowsTab = ({ slug, name }: { slug: string; name: string }) => {
  const q = api.stubs.overview.useQuery({ artistSlug: slug });
  if (q.isLoading) return <Spinner />;
  if (!q.data)
    return <Empty>{q.error?.message ?? "Couldn't load shows."}</Empty>;
  if (!q.data.linked) return <LinkArtist slug={slug} name={name} />;
  return <Shows slug={slug} data={q.data} />;
};

/** Step one: find the artist on setlist.fm so we know which shows are theirs. */
const LinkArtist = ({ slug, name }: { slug: string; name: string }) => {
  const utils = api.useUtils();
  const [query, setQuery] = useState(name);
  const [submitted, setSubmitted] = useState(name);
  const found = api.stubs.findArtist.useQuery(
    { artistSlug: slug, name: submitted },
    { enabled: submitted.length > 0, retry: false }
  );
  const link = api.stubs.link.useMutation({
    onSuccess: () => utils.stubs.overview.invalidate(),
  });
  return (
    <div className='max-w-xl space-y-5'>
      <p className='text-ash'>
        Fans add the shows they went to and they show up on their license. You
        see who was in the room. First, pick your artist on setlist.fm, where
        the show list comes from.
      </p>
      <form
        className='flex gap-2'
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query.trim());
        }}
      >
        <input
          className='field h-11 flex-1'
          aria-label='Artist name'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className='btn-ghost h-11'>
          <Search className='h-4 w-4' /> Search
        </button>
      </form>
      {found.isFetching ? (
        <Spinner />
      ) : found.error ? (
        <p className='text-sm text-signal'>{found.error.message}</p>
      ) : found.data && !found.data.length ? (
        <p className='text-ash'>Nothing on setlist.fm by that name.</p>
      ) : (
        <ul className='panel divide-y divide-graphite'>
          {found.data?.map((a) => (
            <li key={a.mbid} className='flex items-center gap-3 p-4'>
              <span className='min-w-0 flex-1'>
                <span className='block font-semibold'>{a.name}</span>
                {a.disambiguation && (
                  <span className='block text-sm text-ash'>
                    {a.disambiguation}
                  </span>
                )}
              </span>
              <button
                type='button'
                className='btn-primary h-10'
                disabled={link.isPending}
                onClick={() => link.mutate({ artistSlug: slug, mbid: a.mbid })}
              >
                {link.isPending && link.variables?.mbid === a.mbid ? (
                  <Loader2 className='h-4 w-4 animate-spin' />
                ) : (
                  "That's us"
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {link.error && (
        <p className='text-sm text-signal'>{link.error.message}</p>
      )}
    </div>
  );
};

type Data = RouterOutputs["stubs"]["overview"];

const Shows = ({ slug, data }: { slug: string; data: Data }) => {
  const utils = api.useUtils();
  const [open, setOpen] = useState<string | null>(null);
  const sync = api.stubs.sync.useMutation({
    onSuccess: () => utils.stubs.overview.invalidate(),
  });
  const unlink = api.stubs.link.useMutation({
    onSuccess: () => utils.stubs.overview.invalidate(),
  });
  const claimedShows = data.shows.filter((s) => s.stubCount > 0).length;

  return (
    <div className='space-y-8'>
      <div className='grid gap-4 sm:grid-cols-3'>
        <Stat label='Shows added by fans' value={data.stubs} />
        <Stat
          label='Shows with fans'
          value={claimedShows}
          hint={`of ${data.shows.length}`}
        />
        <Stat label='Most shows, one fan' value={data.topFans[0]?.shows ?? 0} />
      </div>

      {!!data.topFans.length && (
        <section>
          <p className='type-label text-ash'>Fans at the most shows</p>
          <ol className='panel mt-3 divide-y divide-graphite'>
            {data.topFans.map((f) => (
              <li
                key={f.licenseId}
                className='flex items-center gap-3 p-3 text-sm'
              >
                <span className='min-w-0 flex-1'>
                  <span className='font-semibold'>@{f.username}</span>
                  <span className='ml-2 text-ash'>{f.email ?? f.city}</span>
                </span>
                <span className='font-mono'>{f.shows}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <div className='flex flex-wrap items-center gap-3'>
          <p className='type-label flex-1 text-ash'>
            Past shows · from setlist.fm
            {data.syncedAt && ` · updated ${date(data.syncedAt)}`}
          </p>
          <button
            type='button'
            className='btn-ghost h-10'
            disabled={sync.isPending}
            onClick={() => sync.mutate({ artistSlug: slug })}
          >
            <RefreshCw
              className={sync.isPending ? "h-4 w-4 animate-spin" : "h-4 w-4"}
            />
            Refresh
          </button>
        </div>
        {sync.error && (
          <p className='mt-2 text-sm text-signal'>{sync.error.message}</p>
        )}
        {!data.shows.length ? (
          <Empty>No past shows on setlist.fm yet.</Empty>
        ) : (
          <ul className='panel mt-3 divide-y divide-graphite'>
            {data.shows.map((s) => (
              <li key={s.id}>
                <button
                  type='button'
                  className='flex w-full items-center gap-3 p-3 text-left hover:bg-graphite/30 disabled:hover:bg-transparent'
                  disabled={!s.stubCount}
                  aria-expanded={open === s.id}
                  onClick={() => setOpen(open === s.id ? null : s.id)}
                >
                  <span className='w-24 shrink-0 font-mono text-xs text-ash'>
                    {date(s.date)}
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate font-semibold'>
                      {s.venue}
                    </span>
                    <span className='block truncate text-sm text-ash'>
                      {s.city}
                    </span>
                  </span>
                  <span className='font-mono text-sm'>
                    {s.stubCount} <span className='text-ash'>fans</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-ash transition-transform ${open === s.id ? "rotate-180" : ""} ${s.stubCount ? "" : "invisible"}`}
                  />
                </button>
                {open === s.id && <ShowFans slug={slug} showId={s.id} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        type='button'
        className='text-sm text-ash hover:text-signal'
        onClick={() => {
          if (confirm("Unlink setlist.fm? Shows fans already added stay."))
            unlink.mutate({ artistSlug: slug, mbid: null });
        }}
      >
        Wrong artist? Unlink setlist.fm
      </button>
    </div>
  );
};

const ShowFans = ({ slug, showId }: { slug: string; showId: string }) => {
  const q = api.stubs.showFans.useQuery({ artistSlug: slug, showId });
  if (q.isLoading)
    return (
      <div className='px-3 pb-3'>
        <Loader2 className='h-4 w-4 animate-spin text-ash' />
      </div>
    );
  return (
    <ul className='space-y-1 px-3 pb-3 text-sm'>
      {q.data?.map((f) => (
        <li key={f.licenseId} className='flex gap-2'>
          <span className='font-semibold'>@{f.username}</span>
          <span className='text-ash'>
            {f.email ?? `${f.city} · not opted in`}
          </span>
        </li>
      ))}
    </ul>
  );
};
