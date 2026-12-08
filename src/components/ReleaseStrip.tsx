/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import Link from "next/link";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { api } from "@/utils/trpc";

/** Upcoming and recent releases. Renders nothing when there are none. */
export const ReleaseStrip = ({
  artistSlug,
  title,
  className,
}: {
  artistSlug: string;
  title: string;
  className?: string;
}) => {
  const q = api.releases.forArtist.useQuery({ artistSlug });
  if (!q.data?.length) return null;
  return (
    <section className={className}>
      <h2 className='type-display mb-4 text-3xl'>{title}</h2>
      <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'>
        {q.data.map((r) => (
          <li key={r.id}>
            <Link
              href={`/a/${artistSlug}/r/${r.slug}`}
              className='group block space-y-2'
            >
              {r.coverUrl ? (
                <img
                  src={r.coverUrl}
                  alt=''
                  className='aspect-square w-full rounded-xl object-cover transition-transform group-hover:scale-[1.02]'
                />
              ) : (
                <div className='aspect-square w-full rounded-xl bg-carbon' />
              )}
              <span className='block truncate font-semibold'>{r.title}</span>
              <span className='type-label block text-ash'>
                {r.out
                  ? "Out now"
                  : `Out ${new Date(r.releaseAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      timeZone: r.timezone,
                    })}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
