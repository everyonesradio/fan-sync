/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import Link from "next/link";
import React, { useMemo, useRef, useState } from "react";

// ** Third-Party Imports
import {
  Camera,
  Check,
  ImageUp,
  Loader2,
  Pause,
  Play,
  Search,
} from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { checkAge } from "@/lib/age";
import { fields } from "@/lib/license-schema";
import type { Catalog } from "@/types/catalog";
import { cn } from "@lib/utils";

import type { BuilderState, PhotoState } from "./state";
import type { PlayerState } from "./useAnthemPlayer";

export const PanelTitle = ({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: React.ReactNode;
}) => (
  <div className='mb-5'>
    <p className='type-label text-volt'>{kicker}</p>
    <h2 className='type-display mt-1 text-4xl sm:text-5xl'>{title}</h2>
    {children && <p className='mt-2 text-ash'>{children}</p>}
  </div>
);

const fieldError = (
  schema: {
    safeParse: (v: unknown) => {
      success: boolean;
      error?: { issues: { message: string }[] };
    };
  },
  value: string
) => {
  if (!value) return null;
  const r = schema.safeParse(value);
  return r.success ? null : r.error?.issues[0]?.message ?? null;
};

const Field = ({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) => (
  <label className='block'>
    <span className='type-label mb-1.5 block text-ash'>{label}</span>
    {children}
    {error ? (
      <span role='alert' className='mt-1.5 block text-sm text-signal'>
        {error}
      </span>
    ) : hint ? (
      <span className='mt-1.5 block text-sm text-ash'>{hint}</span>
    ) : null}
  </label>
);

/* ---------------------------------- Photo --------------------------------- */

export const PhotoPanel = ({
  photo,
  onFile,
}: {
  photo: PhotoState;
  onFile: (file: File) => void;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const take = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onFile(file);
  };

  return (
    <div>
      <PanelTitle kicker='Step 1' title='Your photo'>
        Square works best. Your face, your cat, your vinyl shelf. It&apos;s your
        license.
      </PanelTitle>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          take(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-graphite p-6 text-center transition-colors",
          drag && "border-volt bg-volt/5"
        )}
      >
        <div className='flex flex-wrap justify-center gap-2'>
          <button
            type='button'
            className='btn-primary'
            onClick={() => input.current?.click()}
          >
            <ImageUp className='h-4 w-4' />{" "}
            {photo.previewUrl ? "Pick another" : "Choose a photo"}
          </button>
          <button
            type='button'
            className='btn-ghost sm:hidden'
            onClick={() => camera.current?.click()}
          >
            <Camera className='h-4 w-4' /> Selfie
          </button>
        </div>
        <p className='text-sm text-ash'>
          or drop it here · JPG, PNG, HEIC up to 8 MB
        </p>
        <input
          ref={input}
          type='file'
          accept='image/*'
          className='hidden'
          onChange={(e) => take(e.target.files)}
        />
        <input
          ref={camera}
          type='file'
          accept='image/*'
          capture='user'
          className='hidden'
          onChange={(e) => take(e.target.files)}
        />
      </div>
      <p className='mt-3 min-h-5 text-sm' aria-live='polite'>
        {photo.uploading && (
          <span className='inline-flex items-center gap-2 text-ash'>
            <Loader2 className='h-4 w-4 animate-spin' /> Uploading. Keep going,
            we&apos;ll finish in the background.
          </span>
        )}
        {photo.uploaded && !photo.uploading && (
          <span className='inline-flex items-center gap-2 text-volt'>
            <Check className='h-4 w-4' /> Photo locked in. We strip location
            data from it.
          </span>
        )}
        {photo.error && <span className='text-signal'>{photo.error}</span>}
      </p>
    </div>
  );
};

/* -------------------------------- Identity -------------------------------- */

export const IdentityPanel = ({
  state,
  set,
}: {
  state: BuilderState;
  set: (patch: Partial<BuilderState>) => void;
}) => (
  <div>
    <PanelTitle kicker='Step 2' title='Who are you?'>
      Watch it type onto the card.
    </PanelTitle>
    <div className='space-y-4'>
      <Field
        label='Name on the card'
        error={fieldError(fields.name, state.name)}
      >
        <input
          className='field'
          value={state.name}
          maxLength={40}
          autoComplete='name'
          autoFocus
          placeholder='Sade Adu'
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field
        label='Handle'
        error={fieldError(fields.username, state.username)}
        hint='Shown on explore if you choose to be there.'
      >
        <div className='relative'>
          <span className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ash'>
            @
          </span>
          <input
            className='field pl-8'
            value={state.username}
            maxLength={25}
            autoCapitalize='none'
            autoCorrect='off'
            placeholder='sadefan'
            onChange={(e) =>
              set({
                username: e.target.value.replace(/^@+/, "").replace(/\s/g, ""),
              })
            }
          />
        </div>
      </Field>
      <Field label='City' error={fieldError(fields.city, state.city)}>
        <input
          className='field'
          value={state.city}
          maxLength={40}
          autoComplete='address-level2'
          placeholder='Lagos'
          onChange={(e) => set({ city: e.target.value })}
        />
      </Field>
    </div>
  </div>
);

/* --------------------------------- Anthem --------------------------------- */

export const AnthemPanel = ({
  catalog,
  loading,
  selected,
  player,
  onPick,
  onToggle,
}: {
  catalog: Catalog[];
  loading: boolean;
  selected: Catalog | null;
  player: PlayerState;
  onPick: (track: Catalog) => void;
  onToggle: () => void;
}) => {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return catalog;
    return catalog.filter(
      (t) =>
        t.name.toLowerCase().includes(needle) ||
        t.album_name.toLowerCase().includes(needle)
    );
  }, [catalog, q]);

  return (
    <div className='flex min-h-0 flex-col'>
      <PanelTitle kicker='Step 3' title='Pick your anthem'>
        The one song that made you a fan.
      </PanelTitle>

      <label className='relative mb-3 block'>
        <span className='sr-only'>Filter songs</span>
        <Search
          aria-hidden
          className='pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ash'
        />
        <input
          type='search'
          className='field pl-11'
          placeholder={
            loading ? "Loading the catalog…" : `Search ${catalog.length} songs`
          }
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      {selected && (
        <div className='mb-3 flex items-center gap-3 rounded-xl border border-volt/40 bg-volt/5 px-3 py-2 text-sm'>
          <button
            type='button'
            onClick={onToggle}
            aria-label={player.playing ? "Pause preview" : "Play preview"}
            className='grid h-9 w-9 shrink-0 place-items-center rounded-full bg-volt text-void'
          >
            {player.playing ? (
              <Pause className='h-4 w-4' />
            ) : (
              <Play className='h-4 w-4' />
            )}
          </button>
          <span className='min-w-0 flex-1 truncate'>
            {player.mock
              ? "No preview for this one yet. The card's feeling it anyway."
              : player.source
                ? `Preview via ${player.source === "itunes" ? "iTunes" : "Spotify"}`
                : `“${selected.name}” is on your card`}
          </span>
          {player.storeUrl ? (
            <a
              href={player.storeUrl}
              target='_blank'
              rel='noreferrer'
              className='type-label text-ash hover:text-bone'
            >
              iTunes ↗
            </a>
          ) : (
            <a
              href={selected.track_url}
              target='_blank'
              rel='noreferrer'
              className='type-label text-ash hover:text-bone'
            >
              Spotify ↗
            </a>
          )}
        </div>
      )}

      <ul
        className='scrollbar-hide -mx-2 max-h-[46vh] overflow-y-auto px-2 lg:max-h-[52vh]'
        aria-label='Songs'
      >
        {loading &&
          Array.from({ length: 6 }, (_, i) => (
            <li
              key={i}
              className='my-1 h-14 animate-pulse rounded-xl bg-carbon'
            />
          ))}
        {!loading && filtered.length === 0 && (
          <li className='py-8 text-center text-ash'>
            {catalog.length === 0
              ? "We couldn't load this catalog. Try again in a minute."
              : `Nothing matches “${q}”.`}
          </li>
        )}
        {filtered.map((t) => {
          const on = selected?.id === t.id;
          return (
            <li key={t.id}>
              <button
                type='button'
                onClick={() => onPick(t)}
                aria-pressed={on}
                className={cn(
                  "my-0.5 flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-carbon",
                  on && "bg-carbon ring-1 ring-volt"
                )}
              >
                <img
                  src={t.images[2]?.url ?? t.images[0]?.url}
                  alt=''
                  loading='lazy'
                  className='h-11 w-11 shrink-0 rounded-md bg-graphite object-cover'
                />
                <span className='min-w-0 flex-1'>
                  <span className='block truncate font-semibold'>{t.name}</span>
                  <span className='block truncate text-sm text-ash'>
                    {t.album_name} · {t.release_date.slice(0, 4)}
                  </span>
                </span>
                {on && <Check className='h-4 w-4 shrink-0 text-volt' />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/* -------------------------------- Signature ------------------------------- */

export const SignaturePanel = ({
  signed,
  onClear,
}: {
  signed: boolean;
  onClear: () => void;
}) => (
  <div>
    <PanelTitle kicker='Step 4' title='Sign it'>
      Sign right on the card, on the dotted line. Finger, mouse or pen.
    </PanelTitle>
    <div className='flex gap-2'>
      <button
        type='button'
        className='btn-ghost'
        onClick={onClear}
        disabled={!signed}
      >
        Clear
      </button>
    </div>
  </div>
);

/* ---------------------------------- Issue --------------------------------- */

export const IssuePanel = ({
  state,
  set,
  artistName,
  artistClaimed = false,
  turnstile,
}: {
  state: BuilderState;
  set: (patch: Partial<BuilderState>) => void;
  artistName: string;
  /** Only claimed artists have a team to share contact details with. */
  artistClaimed?: boolean;
  turnstile?: React.ReactNode;
}) => {
  const age = state.birthDate ? checkAge(state.birthDate) : null;
  return (
    <div>
      <PanelTitle kicker='Step 5' title='Issue it'>
        We email you the license and a private link to manage it.
      </PanelTitle>
      <div className='space-y-4'>
        <Field
          label='Email'
          error={fieldError(fields.email, state.email)}
          hint='Never shown on your license.'
        >
          <input
            className='field'
            type='email'
            autoComplete='email'
            inputMode='email'
            value={state.email}
            placeholder='you@example.com'
            onChange={(e) => set({ email: e.target.value })}
          />
        </Field>
        <Field
          label='Date of birth'
          error={
            age && !age.ok
              ? age.reason === "too-young"
                ? "FanSync is for people 13 and older (16 in the EU and UK)."
                : "Check this date."
              : null
          }
          hint="Only to check you're old enough. We don't store it."
        >
          <input
            className='field [color-scheme:dark]'
            type='date'
            value={state.birthDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => set({ birthDate: e.target.value })}
          />
        </Field>

        <fieldset className='space-y-3 rounded-2xl border border-graphite p-4'>
          <legend className='type-label px-1 text-ash'>Your choices</legend>
          <Toggle
            checked={state.isPublic}
            onChange={(isPublic) => set({ isPublic })}
            title='Show my license on explore'
            body='Other fans see your photo, handle, city, anthem and signature. Never your email or name.'
          />
          <Toggle
            checked={state.marketingOptIn}
            onChange={(marketingOptIn) => set({ marketingOptIn })}
            title={`Email me about ${artistName} & FanSync`}
            body='Drops, shows and new stamps. Unsubscribe anytime. Your license email comes either way.'
          />
          {artistClaimed && (
            <Toggle
              checked={state.artistOptIn}
              onChange={(artistOptIn) => set({ artistOptIn })}
              title={`Let ${artistName}'s team contact me`}
              body='Shares your name and email with them. Turn it off anytime from your manage link.'
            />
          )}
        </fieldset>

        <label className='flex items-start gap-3 text-sm'>
          <input
            type='checkbox'
            className='mt-0.5 h-5 w-5 shrink-0 accent-[var(--fs-volt)]'
            checked={state.acceptTerms}
            onChange={(e) => set({ acceptTerms: e.target.checked })}
          />
          <span className='text-bone/90'>
            I agree to the{" "}
            <Link
              href='/terms'
              target='_blank'
              className='underline decoration-volt underline-offset-4'
            >
              terms
            </Link>{" "}
            and{" "}
            <Link
              href='/privacy'
              target='_blank'
              className='underline decoration-volt underline-offset-4'
            >
              privacy policy
            </Link>
            . This license is fan-made and not affiliated with {artistName}.
          </span>
        </label>

        {/* Honeypot: hidden from people and screen readers, tempting to scripts. */}
        <div
          aria-hidden
          className='absolute -left-[9999px] h-px w-px overflow-hidden'
        >
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete='off'
              value={state.honeypot}
              onChange={(e) => set({ honeypot: e.target.value })}
            />
          </label>
        </div>
        {turnstile}
      </div>
    </div>
  );
};

const Toggle = ({
  checked,
  onChange,
  title,
  body,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  body: string;
}) => (
  <button
    type='button'
    role='switch'
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className='flex w-full items-start gap-3 text-left'
  >
    <span
      className={cn(
        "relative mt-0.5 h-6 w-10 shrink-0 rounded-full border transition-colors",
        checked ? "border-volt bg-volt" : "border-graphite bg-void"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-[18px] w-[18px] rounded-full transition-[left,background-color]",
          checked ? "left-[18px] bg-void" : "left-0.5 bg-ash"
        )}
      />
    </span>
    <span>
      <span className='block font-semibold'>{title}</span>
      <span className='block text-sm text-ash'>{body}</span>
    </span>
  </button>
);
