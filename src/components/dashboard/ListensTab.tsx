// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { upload } from "@vercel/blob/client";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  Upload,
} from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { parseMusicLink } from "@/lib/music-links";
import { api, type RouterOutputs } from "@/utils/trpc";

import { cn } from "@lib/utils";

import { Empty, Spinner } from "./Shell";

type Detail = RouterOutputs["listens"]["get"];
type Link = Detail["links"][number];

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

const STATE_LABEL: Record<Link["state"], string> = {
  ok: "Live",
  expired: "Expired",
  revoked: "Turned off",
  used_up: "Out of plays",
};

export const ListensTab = ({ slug }: { slug: string }) => {
  const [open, setOpen] = useState<string | null>(null);
  if (open)
    return <ListenDetail slug={slug} id={open} back={() => setOpen(null)} />;
  return <ListenList slug={slug} onOpen={setOpen} />;
};

const ListenList = ({
  slug,
  onOpen,
}: {
  slug: string;
  onOpen: (id: string) => void;
}) => {
  const list = api.listens.list.useQuery({ artistSlug: slug });
  const [title, setTitle] = useState("");
  const create = api.listens.save.useMutation({
    onSuccess: (r) => onOpen(r.id),
  });
  return (
    <div className='space-y-6'>
      <p className='max-w-xl text-ash'>
        Share unreleased music with press, curators and collaborators. Everyone
        gets their own link, and you see who listened and how far they got.
        Streaming only.
      </p>
      <form
        className='flex flex-wrap gap-2'
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({
            artistSlug: slug,
            title,
            note: null,
            fanMode: false,
          });
        }}
      >
        <input
          className='field h-11 max-w-sm'
          required
          maxLength={120}
          placeholder='Title, e.g. Ginger (final mix)'
          aria-label='New listen title'
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button className='btn-primary h-11' disabled={create.isPending}>
          <Plus className='h-4 w-4' /> New private listen
        </button>
      </form>
      {create.error && (
        <p className='text-sm text-signal'>{create.error.message}</p>
      )}
      {list.isLoading ? (
        <Spinner />
      ) : !list.data?.length ? (
        <Empty>No private listens yet.</Empty>
      ) : (
        <ul className='panel divide-y divide-graphite'>
          {list.data.map((l) => (
            <li key={l.id}>
              <button
                type='button'
                className='flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left hover:bg-graphite/30'
                onClick={() => onOpen(l.id)}
              >
                <span className='min-w-0 flex-1 truncate font-semibold'>
                  {l.title}
                  {l.fanMode && (
                    <span className='type-label ml-2 text-volt'>
                      Fan early listen
                    </span>
                  )}
                </span>
                <span className='font-mono text-sm text-ash'>
                  {l.tracks} tracks · {l.opened}/{l.links} opened · {l.plays}{" "}
                  plays
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ListenDetail = ({
  slug,
  id,
  back,
}: {
  slug: string;
  id: string;
  back: () => void;
}) => {
  const utils = api.useUtils();
  const q = api.listens.get.useQuery({ artistSlug: slug, id });
  const refresh = () => {
    void utils.listens.get.invalidate();
    void utils.listens.list.invalidate();
  };
  const save = api.listens.save.useMutation({ onSuccess: refresh });
  const remove = api.listens.remove.useMutation({ onSuccess: back });

  if (q.isLoading) return <Spinner />;
  if (!q.data) return <Empty>{q.error?.message ?? "Not found."}</Empty>;
  const d = q.data;

  return (
    <div className='space-y-10'>
      <div>
        <button
          type='button'
          className='type-label flex items-center gap-1 text-ash hover:text-bone'
          onClick={back}
        >
          <ArrowLeft className='h-3 w-3' /> All private listens
        </button>
        <h2 className='type-display mt-2 text-4xl'>{d.title}</h2>
      </div>

      <section className='grid gap-6 md:grid-cols-2'>
        <div className='space-y-3'>
          <p className='type-label text-ash'>Note to listeners</p>
          <textarea
            className='field h-28 py-3'
            maxLength={500}
            defaultValue={d.note ?? ""}
            placeholder='A line about the track, credits, what you want feedback on.'
            aria-label='Note to listeners'
            onBlur={(e) =>
              e.target.value !== (d.note ?? "") &&
              save.mutate({
                artistSlug: slug,
                id,
                title: d.title,
                note: e.target.value,
                fanMode: d.fanMode,
                tierIds: d.tierIds,
              })
            }
          />
        </div>
        <FanAccess
          slug={slug}
          fanMode={d.fanMode}
          tierIds={d.tierIds}
          onSave={(fanMode, tierIds) =>
            save.mutate({
              artistSlug: slug,
              id,
              title: d.title,
              note: d.note,
              fanMode,
              tierIds,
            })
          }
        />
      </section>

      <Tracks slug={slug} detail={d} onChange={refresh} />
      <Links slug={slug} detail={d} onChange={refresh} />
      <Contacts slug={slug} />

      <button
        type='button'
        className='text-sm text-ash hover:text-signal'
        disabled={remove.isPending}
        onClick={() => {
          if (confirm("Delete this listen, its music and every link to it?"))
            remove.mutate({ artistSlug: slug, id });
        }}
      >
        Delete this private listen
      </button>
    </div>
  );
};

/** Early listen for license holders, optionally only some Inner Circle tiers. */
const FanAccess = ({
  slug,
  fanMode,
  tierIds,
  onSave,
}: {
  slug: string;
  fanMode: boolean;
  tierIds: string[];
  onSave: (fanMode: boolean, tierIds: string[]) => void;
}) => {
  const circle = api.circle.overview.useQuery({ artistSlug: slug });
  const tiers = circle.data?.tiers ?? [];
  const toggle = (id: string) =>
    onSave(
      true,
      tierIds.includes(id) ? tierIds.filter((t) => t !== id) : [...tierIds, id]
    );
  return (
    <div className='panel p-4'>
      <label className='flex cursor-pointer items-start gap-3'>
        <input
          type='checkbox'
          className='mt-1 accent-volt'
          checked={fanMode}
          onChange={(e) => onSave(e.target.checked, tierIds)}
        />
        <span>
          <span className='block font-semibold'>Early listen for fans</span>
          <span className='text-sm text-ash'>
            License holders can play it from their private manage link, and it
            joins their history once they&apos;ve listened.
          </span>
        </span>
      </label>
      {fanMode && tiers.length > 0 && (
        <div className='mt-4 border-t border-graphite pt-3'>
          <p className='text-sm text-ash'>
            {tierIds.length
              ? "Only these Inner Circle tiers:"
              : "Every license holder. Or only these Inner Circle tiers:"}
          </p>
          <div className='mt-2 flex flex-wrap gap-2'>
            {tiers.map((t) => (
              <button
                key={t.id}
                type='button'
                aria-pressed={tierIds.includes(t.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm",
                  tierIds.includes(t.id)
                    ? "border-volt text-bone"
                    : "border-graphite text-ash hover:text-bone"
                )}
                onClick={() => toggle(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const Tracks = ({
  slug,
  detail,
  onChange,
}: {
  slug: string;
  detail: Detail;
  onChange: () => void;
}) => {
  const add = api.listens.addTrack.useMutation({ onSuccess: onChange });
  const remove = api.listens.removeTrack.useMutation({ onSuccess: onChange });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFiles = async (files: FileList | null) => {
    setError(null);
    for (const file of Array.from(files ?? [])) {
      setBusy(file.name);
      try {
        const safe = file.name.replace(/[^\w.-]+/g, "-").slice(-80);
        const blob = await upload(`listens/${detail.id}/${safe}`, file, {
          access: "private",
          handleUploadUrl: "/api/listens/upload",
          clientPayload: JSON.stringify({
            artistSlug: slug,
            listenId: detail.id,
          }),
          multipart: file.size > 20 * 1024 * 1024,
        });
        await add.mutateAsync({
          artistSlug: slug,
          listenId: detail.id,
          pathname: blob.pathname,
          title: file.name.replace(/\.[^.]+$/, "").slice(0, 120),
        });
      } catch (e) {
        setError(`${file.name}: ${(e as Error).message}`);
      }
    }
    setBusy(null);
  };

  return (
    <section>
      <p className='type-label text-ash'>Music</p>
      <ul className='panel mt-3 divide-y divide-graphite'>
        {detail.tracks.map((t, i) => (
          <li key={t.id} className='flex items-center gap-3 p-3 text-sm'>
            <span className='w-5 font-mono text-ash'>{i + 1}</span>
            <span className='min-w-0 flex-1 truncate font-semibold'>
              {t.title}
            </span>
            <span className='shrink-0 font-mono text-ash'>
              {t.kind === "link" && t.url ? (
                <a
                  href={t.url}
                  target='_blank'
                  rel='noreferrer'
                  className='inline-flex items-center gap-1 hover:text-bone'
                >
                  {t.provider}
                  <ExternalLink className='h-3 w-3' />
                </a>
              ) : t.size != null ? (
                `${(t.size / 1024 / 1024).toFixed(1)} MB`
              ) : null}
            </span>
            <button
              type='button'
              className='text-ash hover:text-signal'
              onClick={() => remove.mutate({ artistSlug: slug, trackId: t.id })}
            >
              Remove
            </button>
          </li>
        ))}
        {!detail.tracks.length && (
          <li className='p-4 text-ash'>
            Nothing to play yet. Add a link to your music below.
          </li>
        )}
      </ul>

      <AddLink slug={slug} detail={detail} onChange={onChange} />

      <div className='mt-5 border-t border-graphite pt-4'>
        <p className='text-sm text-ash'>
          No link? Upload the audio instead. MP3, WAV, FLAC, AAC or M4A, up to
          200 MB each, stored privately and streamed through URLs that expire.
        </p>
        <label className='btn-ghost mt-3 cursor-pointer'>
          {busy ? (
            <Loader2 className='h-4 w-4 animate-spin' />
          ) : (
            <Upload className='h-4 w-4' />
          )}
          {busy ? `Uploading ${busy}` : "Upload audio"}
          <input
            type='file'
            accept='audio/*'
            multiple
            className='sr-only'
            disabled={!!busy}
            onChange={(e) => void onFiles(e.target.files)}
          />
        </label>
        {error && <p className='mt-2 text-sm text-signal'>{error}</p>}
      </div>
    </section>
  );
};

/** Paste a link: the main way to add music to a private listen. */
const AddLink = ({
  slug,
  detail,
  onChange,
}: {
  slug: string;
  detail: Detail;
  onChange: () => void;
}) => {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const add = api.listens.addLink.useMutation({
    onSuccess: () => {
      setUrl("");
      setTitle("");
      onChange();
    },
  });
  const parsed = url.trim() ? parseMusicLink(url) : null;
  const fallbackTitle = detail.tracks.length ? "" : detail.title;

  return (
    <form
      className='mt-4 space-y-3'
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate({
          artistSlug: slug,
          listenId: detail.id,
          url,
          title: title.trim() || fallbackTitle,
        });
      }}
    >
      <label className='block'>
        <span className='text-sm text-ash'>Link to the music</span>
        <input
          className='field mt-1 h-11'
          type='url'
          inputMode='url'
          placeholder='https://soundcloud.com/you/track/s-AbC123'
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
      </label>
      {url.trim() && (
        <p className='font-mono text-xs text-ash'>
          {!parsed
            ? "Paste a full link that starts with https://"
            : parsed.embedUrl
              ? `${parsed.provider} · plays right on the listen page`
              : `${parsed.provider} · opens in a new tab after they press play`}
        </p>
      )}
      <label className='block'>
        <span className='text-sm text-ash'>Title</span>
        <input
          className='field mt-1 h-11'
          placeholder={fallbackTitle || "Track or project name"}
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          required={!fallbackTitle}
        />
      </label>
      {add.error && <p className='text-sm text-signal'>{add.error.message}</p>}
      <button className='btn-primary' disabled={add.isPending || !parsed}>
        {add.isPending ? (
          <Loader2 className='h-4 w-4 animate-spin' />
        ) : (
          <Plus className='h-4 w-4' />
        )}
        Add link
      </button>
      <p className='text-sm text-ash'>
        Private SoundCloud, unlisted YouTube, Spotify, Google Drive or Dropbox
        all work. Each listener only gets the link after their own listen link
        checks out, but once they have it, it&apos;s as private as that service
        makes it. For music that must not travel, upload the audio.
      </p>
    </form>
  );
};

const Links = ({
  slug,
  detail,
  onChange,
}: {
  slug: string;
  detail: Detail;
  onChange: () => void;
}) => {
  const contacts = api.listens.contacts.useQuery({ artistSlug: slug });
  const create = api.listens.createLink.useMutation({
    onSuccess: () => {
      onChange();
      void contacts.refetch();
      setForm(blank);
    },
  });
  const revoke = api.listens.revokeLink.useMutation({ onSuccess: onChange });
  const blank = {
    contactId: "",
    name: "",
    email: "",
    kind: "press" as const,
    outlet: "",
    expires: "",
    limit: "",
    send: true,
  };
  const [form, setForm] = useState<
    Omit<typeof blank, "kind"> & {
      kind: "press" | "curator" | "collaborator" | "other";
    }
  >(blank);
  const [copied, setCopied] = useState<string | null>(null);
  const isNew = !form.contactId;

  return (
    <section>
      <p className='type-label text-ash'>Links & listen log</p>
      <div className='mt-3 space-y-3'>
        {detail.links.map((k) => (
          <div key={k.id} className='panel p-4'>
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              <span className='font-semibold'>{k.label}</span>
              <span className='text-sm text-ash'>
                {[k.outlet, k.email].filter(Boolean).join(" · ") ||
                  (k.kind === "fan" ? "Fan early listen" : "")}
              </span>
              <span className='type-label ml-auto text-ash'>
                {STATE_LABEL[k.state]}
                {k.playLimit != null && ` · ${k.plays}/${k.playLimit} plays`}
                {k.expiresAt && ` · until ${when(k.expiresAt)}`}
              </span>
            </div>
            <p className='mt-1 font-mono text-xs text-ash'>
              {k.firstOpenedAt
                ? `First played ${when(k.firstOpenedAt)} · last ${when(k.lastOpenedAt)}`
                : k.emailedAt
                  ? `Emailed ${when(k.emailedAt)} · not played yet`
                  : "Not played yet"}
            </p>
            {!!k.firstOpenedAt && (
              <ul className='mt-3 space-y-2'>
                {k.tracks.map((t) => (
                  <li key={t.trackId} className='text-sm'>
                    <div className='flex justify-between gap-3'>
                      <span className='truncate'>{t.title}</span>
                      <span className='font-mono text-xs text-ash'>
                        {t.kind === "link"
                          ? `opened ${t.plays}×`
                          : `${t.plays} ${t.plays === 1 ? "play" : "plays"} · ${
                              t.percent != null
                                ? `${t.percent}%`
                                : `${t.furthestSec}s`
                            }`}
                      </span>
                    </div>
                    <div className='mt-1 h-1.5 rounded-full bg-graphite'>
                      <div
                        className='h-full rounded-full bg-volt'
                        style={{
                          width: `${t.percent ?? (t.plays ? 100 : 0)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {k.url && (
              <div className='mt-3 flex flex-wrap gap-2'>
                <button
                  type='button'
                  className='btn-ghost h-9 text-sm'
                  onClick={() => {
                    void navigator.clipboard.writeText(k.url!);
                    setCopied(k.id);
                  }}
                >
                  <Copy className='h-4 w-4' />
                  {copied === k.id ? "Copied" : "Copy link"}
                </button>
                <button
                  type='button'
                  className='btn-ghost h-9 text-sm'
                  onClick={() =>
                    revoke.mutate({
                      artistSlug: slug,
                      id: k.id,
                      revoked: k.state !== "revoked",
                    })
                  }
                >
                  {k.state === "revoked" ? "Turn back on" : "Turn off"}
                </button>
              </div>
            )}
          </div>
        ))}
        {!detail.links.length && (
          <p className='text-ash'>No links yet. Add the first person below.</p>
        )}
      </div>

      <form
        className='panel mt-4 grid gap-3 p-4 sm:grid-cols-2'
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({
            artistSlug: slug,
            listenId: detail.id,
            ...(isNew
              ? {
                  contact: {
                    name: form.name,
                    email: form.email,
                    kind: form.kind,
                    outlet: form.outlet || null,
                  },
                }
              : { contactId: form.contactId }),
            expiresAt: form.expires
              ? new Date(`${form.expires}T23:59:59`).toISOString()
              : null,
            playLimit: form.limit ? Number(form.limit) : null,
            send: form.send,
          });
        }}
      >
        <p className='font-semibold sm:col-span-2'>New link</p>
        <label className='space-y-1 sm:col-span-2'>
          <span className='type-label text-ash'>For</span>
          <select
            className='field'
            value={form.contactId}
            onChange={(e) => setForm({ ...form, contactId: e.target.value })}
          >
            <option value=''>Someone new</option>
            {contacts.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.outlet ?? c.kind}
              </option>
            ))}
          </select>
        </label>
        {isNew && (
          <>
            <input
              className='field'
              required
              placeholder='Name'
              aria-label='Name'
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className='field'
              required
              type='email'
              placeholder='Email'
              aria-label='Email'
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <select
              className='field'
              aria-label='Kind'
              value={form.kind}
              onChange={(e) =>
                setForm({ ...form, kind: e.target.value as typeof form.kind })
              }
            >
              <option value='press'>Press</option>
              <option value='curator'>Curator</option>
              <option value='collaborator'>Collaborator</option>
              <option value='other'>Other</option>
            </select>
            <input
              className='field'
              placeholder='Outlet or playlist (optional)'
              aria-label='Outlet'
              value={form.outlet}
              onChange={(e) => setForm({ ...form, outlet: e.target.value })}
            />
          </>
        )}
        <label className='space-y-1'>
          <span className='type-label text-ash'>Expires (optional)</span>
          <input
            className='field [color-scheme:dark]'
            type='date'
            value={form.expires}
            onChange={(e) => setForm({ ...form, expires: e.target.value })}
          />
        </label>
        <label className='space-y-1'>
          <span className='type-label text-ash'>Play limit (optional)</span>
          <input
            className='field'
            type='number'
            min={1}
            max={1000}
            placeholder='Unlimited'
            value={form.limit}
            onChange={(e) => setForm({ ...form, limit: e.target.value })}
          />
        </label>
        <label className='flex items-center gap-2 text-sm sm:col-span-2'>
          <input
            type='checkbox'
            className='accent-volt'
            checked={form.send}
            onChange={(e) => setForm({ ...form, send: e.target.checked })}
          />
          Email them the link now
        </label>
        {create.error && (
          <p className='text-sm text-signal sm:col-span-2'>
            {create.error.message}
          </p>
        )}
        <button
          className='btn-primary sm:col-span-2 sm:justify-self-start'
          disabled={create.isPending || !detail.tracks.length}
        >
          {form.send ? "Create & email link" : "Create link"}
        </button>
        {!detail.tracks.length && (
          <p className='text-sm text-ash sm:col-span-2'>
            Add a link or upload a track first.
          </p>
        )}
      </form>
    </section>
  );
};

const Contacts = ({ slug }: { slug: string }) => {
  const q = api.listens.contacts.useQuery({ artistSlug: slug });
  const remove = api.listens.removeContact.useMutation({
    onSuccess: () => q.refetch(),
  });
  if (!q.data?.length) return null;
  return (
    <section>
      <p className='type-label text-ash'>Contacts</p>
      <p className='mt-1 text-sm text-ash'>
        Press and curators you&apos;ve sent links to. They&apos;re kept apart
        from fans and never appear in the fan export.
      </p>
      <ul className='panel mt-3 divide-y divide-graphite text-sm'>
        {q.data.map((c) => (
          <li key={c.id} className='flex items-center gap-3 p-3'>
            <span className='min-w-0 flex-1'>
              <span className='font-semibold'>{c.name}</span>
              <span className='ml-2 text-ash'>
                {[c.outlet, c.kind, c.email].filter(Boolean).join(" · ")}
              </span>
            </span>
            <button
              type='button'
              className='text-ash hover:text-signal'
              onClick={() => remove.mutate({ artistSlug: slug, id: c.id })}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
