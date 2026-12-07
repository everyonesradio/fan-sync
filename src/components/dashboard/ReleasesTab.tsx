/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import Link from "next/link";
import React, { useState } from "react";

// ** Third-Party Imports
import { ImagePlus, Loader2, Plus, Search } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import {
  RELEASE_KINDS,
  SERVICES,
  type ServiceKey,
  serviceLabel,
} from "@/lib/releases";
import { api, type RouterOutputs } from "@/utils/trpc";

import { uploadImage } from "./BrandingTab";
import { Empty, Spinner } from "./Shell";

type Row = RouterOutputs["releases"]["list"][number];

type Draft = {
  id?: string;
  title: string;
  kind: (typeof RELEASE_KINDS)[number];
  releaseDate: string;
  timezone: string;
  cover: { url: string; path?: string } | null;
  upc: string | null;
  spotifyId: string | null;
  links: Partial<Record<ServiceKey, string>>;
};

const browserTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

const emptyDraft = (): Draft => ({
  title: "",
  kind: "single",
  releaseDate: "",
  timezone: browserTz(),
  cover: null,
  upc: null,
  spotifyId: null,
  links: {},
});

const fromRow = (r: Row): Draft => ({
  id: r.id,
  title: r.title,
  kind: r.kind as Draft["kind"],
  releaseDate: r.releaseDate,
  timezone: r.timezone,
  cover: r.coverUrl ? { url: r.coverUrl } : null,
  upc: r.upc,
  spotifyId: r.spotifyId,
  links: Object.fromEntries(r.linkUrls.map((l) => [l.service, l.url])),
});

export const ReleasesTab = ({ slug }: { slug: string }) => {
  const list = api.releases.list.useQuery({ artistSlug: slug });
  const [draft, setDraft] = useState<Draft | null>(null);

  if (draft) {
    return (
      <ReleaseForm slug={slug} initial={draft} onDone={() => setDraft(null)} />
    );
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='max-w-xl text-ash'>
          A page per release on your FanSync. Before release day fans ask to be
          told; on the day they get one email and the page turns into listen
          links.
        </p>
        <button
          type='button'
          className='btn-primary'
          onClick={() => setDraft(emptyDraft())}
        >
          <Plus className='h-4 w-4' /> New release
        </button>
      </div>
      {list.isLoading ? (
        <Spinner />
      ) : !list.data?.length ? (
        <Empty>No releases yet. Add the next one and share its page.</Empty>
      ) : (
        <ul className='space-y-3'>
          {list.data.map((r) => {
            const clicks = Object.values(r.clicks).reduce((a, b) => a + b, 0);
            return (
              <li
                key={r.id}
                className='panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center'
              >
                {r.coverUrl ? (
                  <img
                    src={r.coverUrl}
                    alt=''
                    className='h-20 w-20 shrink-0 rounded-lg object-cover'
                  />
                ) : (
                  <div className='h-20 w-20 shrink-0 rounded-lg bg-graphite' />
                )}
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-lg font-semibold'>{r.title}</p>
                  <p className='type-label text-ash'>
                    {r.kind} · {r.releaseDate} ·{" "}
                    {r.out
                      ? r.emailedAt
                        ? "Out · email sent"
                        : "Out"
                      : "Upcoming"}
                  </p>
                  <div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm'>
                    <span>
                      <strong>{r.signups}</strong>{" "}
                      <span className='text-ash'>signed up</span>
                    </span>
                    <span>
                      <strong>{clicks}</strong>{" "}
                      <span className='text-ash'>listen clicks</span>
                    </span>
                    {Object.entries(r.clicks).map(([s, n]) => (
                      <span key={s} className='text-ash'>
                        {serviceLabel(s)} {n}
                      </span>
                    ))}
                  </div>
                </div>
                <div className='flex gap-2'>
                  <Link
                    href={`/a/${slug}/r/${r.slug}`}
                    className='btn-ghost h-10'
                  >
                    Page
                  </Link>
                  <button
                    type='button'
                    className='btn-ghost h-10'
                    onClick={() => setDraft(fromRow(r))}
                  >
                    Edit
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const ReleaseForm = ({
  slug,
  initial,
  onDone,
}: {
  slug: string;
  initial: Draft;
  onDone: () => void;
}) => {
  const utils = api.useUtils();
  const [d, setD] = useState<Draft>(initial);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) =>
    setD((prev) => ({ ...prev, ...patch }));
  const done = () => {
    void utils.releases.list.invalidate();
    onDone();
  };

  const lookup = api.releases.lookup.useMutation({
    onSuccess: (r) =>
      set({
        title: r.title || d.title,
        kind: r.kind,
        releaseDate: r.releaseDate ?? d.releaseDate,
        cover: r.coverUrl ? { url: r.coverUrl } : d.cover,
        upc: r.upc,
        spotifyId: r.spotifyId,
        links: {
          ...d.links,
          ...Object.fromEntries(r.links.map((l) => [l.service, l.url])),
        },
      }),
  });
  const save = api.releases.save.useMutation({ onSuccess: done });
  const remove = api.releases.remove.useMutation({ onSuccess: done });

  return (
    <form
      className='grid gap-10 md:grid-cols-[1fr_260px]'
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({
          artistSlug: slug,
          id: d.id,
          title: d.title,
          kind: d.kind,
          releaseDate: d.releaseDate,
          timezone: d.timezone,
          cover: d.cover,
          upc: d.upc,
          spotifyId: d.spotifyId,
          links: SERVICES.flatMap((s) =>
            d.links[s.key]?.trim()
              ? [{ service: s.key, url: d.links[s.key]!.trim() }]
              : []
          ),
        });
      }}
    >
      <div className='space-y-6'>
        <h2 className='type-display text-4xl'>
          {d.id ? "Edit release" : "New release"}
        </h2>

        <div className='panel space-y-2 p-4'>
          <p className='type-label text-ash'>Fill from a link</p>
          <div className='flex gap-2'>
            <input
              className='field h-11 flex-1'
              placeholder='Spotify album link or UPC'
              aria-label='Spotify album link or UPC'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              type='button'
              className='btn-ghost h-11'
              disabled={query.trim().length < 3 || lookup.isPending}
              onClick={() => lookup.mutate({ artistSlug: slug, query })}
            >
              {lookup.isPending ? (
                <Loader2 className='h-4 w-4 animate-spin' />
              ) : (
                <Search className='h-4 w-4' />
              )}
              Look up
            </button>
          </div>
          <p className='text-sm text-ash'>
            We find it on Spotify, then the same UPC on Apple Music and Deezer.
            Unreleased music often isn&apos;t listed yet; fill in the rest by
            hand.
          </p>
          {lookup.error && (
            <p className='text-sm text-signal'>{lookup.error.message}</p>
          )}
        </div>

        <label className='block space-y-1'>
          <span className='type-label text-ash'>Title</span>
          <input
            className='field'
            required
            maxLength={120}
            value={d.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <div className='grid gap-4 sm:grid-cols-3'>
          <label className='block space-y-1'>
            <span className='type-label text-ash'>Type</span>
            <select
              className='field'
              value={d.kind}
              onChange={(e) => set({ kind: e.target.value as Draft["kind"] })}
            >
              {RELEASE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k === "ep" ? "EP" : k[0].toUpperCase() + k.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className='block space-y-1'>
            <span className='type-label text-ash'>Release day</span>
            <input
              className='field [color-scheme:dark]'
              type='date'
              required
              value={d.releaseDate}
              onChange={(e) => set({ releaseDate: e.target.value })}
            />
          </label>
          <label className='block space-y-1'>
            <span className='type-label text-ash'>Time zone</span>
            <input
              className='field'
              required
              value={d.timezone}
              onChange={(e) => set({ timezone: e.target.value })}
              placeholder='Africa/Lagos'
            />
          </label>
        </div>
        <p className='-mt-3 text-sm text-ash'>
          It goes out at midnight on release day in this time zone. The email
          follows within the hour.
        </p>

        <fieldset className='space-y-3'>
          <legend className='type-label text-ash'>Listen links</legend>
          {SERVICES.map((s) => (
            <label key={s.key} className='flex items-center gap-3'>
              <span className='w-32 shrink-0 text-sm'>{s.label}</span>
              <input
                className='field h-11'
                type='url'
                placeholder='https://'
                value={d.links[s.key] ?? ""}
                onChange={(e) =>
                  set({ links: { ...d.links, [s.key]: e.target.value } })
                }
              />
            </label>
          ))}
        </fieldset>

        {save.error && (
          <p className='text-sm text-signal'>{save.error.message}</p>
        )}
        <div className='flex flex-wrap gap-3'>
          <button className='btn-primary' disabled={save.isPending}>
            {d.id ? "Save" : "Create page"}
          </button>
          <button type='button' className='btn-ghost' onClick={onDone}>
            Cancel
          </button>
          {d.id && (
            <button
              type='button'
              className='btn-ghost ml-auto text-signal'
              disabled={remove.isPending}
              onClick={() => {
                if (confirm("Delete this release page and its sign-ups?"))
                  remove.mutate({ artistSlug: slug, id: d.id! });
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      <div className='space-y-3'>
        <p className='type-label text-ash'>Cover</p>
        {d.cover ? (
          <img
            src={d.cover.url}
            alt=''
            className='aspect-square w-full rounded-xl object-cover'
          />
        ) : (
          <div className='grid aspect-square w-full place-items-center rounded-xl border border-dashed border-graphite text-sm text-ash'>
            No cover yet
          </div>
        )}
        <label className='btn-ghost w-full cursor-pointer'>
          {uploading ? (
            <Loader2 className='h-4 w-4 animate-spin' />
          ) : (
            <ImagePlus className='h-4 w-4' />
          )}
          Upload cover
          <input
            type='file'
            accept='image/*'
            className='sr-only'
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              setUploadError(null);
              try {
                set({ cover: await uploadImage(file) });
              } catch (err) {
                setUploadError((err as Error).message);
              } finally {
                setUploading(false);
              }
            }}
          />
        </label>
        {uploadError && <p className='text-sm text-signal'>{uploadError}</p>}
      </div>
    </form>
  );
};
