/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import React, { useEffect, useState } from "react";

// ** Third-Party Imports
import { Download, X } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { useDebounced } from "@/hooks/useDebounced";
import { formatLicenseNumber } from "@/lib/slug";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

import { Empty, Spinner } from "./Shell";

const date = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" })
    : "—";

export const FansTab = ({ slug }: { slug: string }) => {
  const [q, setQ] = useState("");
  const [optedIn, setOptedIn] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const query = useDebounced(q, 250);
  const list = api.dashboard.fans.useInfiniteQuery(
    { slug, q: query || undefined, optedIn: optedIn || undefined },
    { getNextPageParam: (p) => p.nextCursor }
  );
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center gap-3'>
        <input
          className='field h-11 max-w-xs'
          placeholder='Search handle, city or license'
          aria-label='Search fans'
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className='flex items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={optedIn}
            onChange={(e) => setOptedIn(e.target.checked)}
            className='accent-volt'
          />
          Opted in only
        </label>
        <a
          href={`/api/dashboard/${slug}/export`}
          className='btn-primary ml-auto h-11'
        >
          <Download className='h-4 w-4' /> Export CSV
        </a>
      </div>
      <p className='text-sm text-ash'>
        Names and emails show for fans who opted in to hearing from you. The
        export has every one of them, free, whenever you want it.
      </p>

      {list.isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty>{query ? "No fans match that." : "No fans yet."}</Empty>
      ) : (
        <div className='panel overflow-x-auto'>
          <table className='w-full min-w-[640px] text-left text-sm'>
            <thead className='type-label text-ash'>
              <tr className='border-b border-graphite'>
                <th className='p-3 font-normal'>No.</th>
                <th className='p-3 font-normal'>Fan</th>
                <th className='p-3 font-normal'>City</th>
                <th className='p-3 font-normal'>Contact</th>
                <th className='p-3 font-normal'>Joined</th>
                <th className='p-3 text-right font-normal'>History</th>
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr
                  key={f.licenseId}
                  className='cursor-pointer border-b border-graphite/60 last:border-0 hover:bg-graphite/30'
                  onClick={() => setOpen(f.licenseId)}
                >
                  <td className='p-3 font-mono text-ash'>
                    {formatLicenseNumber(f.number)}
                  </td>
                  <td className='p-3'>
                    <span className='flex items-center gap-3'>
                      <img
                        src={f.photoUrl}
                        alt=''
                        className='h-8 w-8 shrink-0 rounded-full object-cover'
                      />
                      <span>
                        <span className='block font-semibold'>
                          @{f.username}
                        </span>
                        {f.name && (
                          <span className='block text-ash'>{f.name}</span>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className='p-3'>{f.city}</td>
                  <td className='p-3'>
                    {f.email ?? <span className='text-ash'>Not opted in</span>}
                  </td>
                  <td className='p-3 font-mono text-ash'>{date(f.joinedAt)}</td>
                  <td className='p-3 text-right font-mono'>{f.events}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.hasNextPage && (
        <button
          type='button'
          className='btn-ghost mx-auto flex'
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          More fans
        </button>
      )}
      {open && (
        <FanDrawer slug={slug} id={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
};

const FanDrawer = ({
  slug,
  id,
  onClose,
}: {
  slug: string;
  id: string;
  onClose: () => void;
}) => {
  const fan = api.dashboard.fan.useQuery({ slug, licenseId: id });
  const f = fan.data;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className='fixed inset-0 z-50 flex justify-end bg-void/70'
      role='dialog'
      aria-modal='true'
      aria-label='Fan details'
    >
      <div aria-hidden className='absolute inset-0' onClick={onClose} />
      <div className='relative h-full w-full max-w-md overflow-y-auto border-l border-graphite bg-carbon p-6'>
        <button
          type='button'
          className='ml-auto flex h-9 w-9 items-center justify-center rounded-full hover:bg-graphite'
          onClick={onClose}
          aria-label='Close'
        >
          <X className='h-5 w-5' />
        </button>
        {!f ? (
          <Spinner />
        ) : (
          <div className='space-y-6'>
            <div className='flex items-center gap-4'>
              <img
                src={f.photoUrl}
                alt=''
                className='h-16 w-16 rounded-full object-cover'
              />
              <div>
                <p className='type-label text-ash'>
                  Fan {formatLicenseNumber(f.number)}
                </p>
                <p className='text-xl font-semibold'>@{f.username}</p>
                <p className='text-ash'>{f.city}</p>
              </div>
            </div>
            <dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm'>
              <dt className='text-ash'>Name</dt>
              <dd>{f.name ?? "Not opted in"}</dd>
              <dt className='text-ash'>Email</dt>
              <dd className='break-all'>{f.email ?? "Not opted in"}</dd>
              <dt className='text-ash'>Anthem</dt>
              <dd>{f.anthem ?? "—"}</dd>
              <dt className='text-ash'>On explore</dt>
              <dd>{f.isPublic ? "Yes" : "No"}</dd>
            </dl>
            <div>
              <p className='type-label text-ash'>History</p>
              <ol className='mt-3 space-y-3 border-l border-graphite pl-4'>
                {f.history.map((e, i) => (
                  <li key={i} className='relative'>
                    <span
                      className={cn(
                        "absolute -left-[21px] top-1.5 h-2 w-2 rounded-full",
                        i === 0 ? "bg-volt" : "bg-graphite"
                      )}
                    />
                    <p className='font-semibold'>{e.label}</p>
                    <p className='font-mono text-xs text-ash'>{date(e.at)}</p>
                  </li>
                ))}
                {f.history.length === 0 && (
                  <li className='text-ash'>Nothing yet.</li>
                )}
              </ol>
            </div>
            <a href={`/license/${f.licenseId}`} className='btn-ghost'>
              Open license
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
