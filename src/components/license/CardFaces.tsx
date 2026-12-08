/* eslint-disable @next/next/no-img-element -- photos are blob: previews or remote art; next/image adds nothing here */

// ** React/Next.js Imports
import React, { useMemo } from "react";

// ** Third-Party Imports
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { formatLicenseNumber, formatSerial } from "@/lib/slug";

import { cn } from "@lib/utils";

import { guillocheSvg, seedFrom, svgDataUri } from "./guilloche";
import { qrPath } from "./qr";
import { SIG_H, SIG_W } from "./signature";
import { TypedText } from "./TypedText";
import type { CardData, CardRegion } from "./types";

type FaceProps = {
  data: CardData;
  active?: CardRegion | null;
  onRegion?: (region: CardRegion) => void;
  playing?: boolean;
  signatureSlot?: React.ReactNode;
};

/** Shrink long artist names so they fit two lines without breaking words. */
const nameSize = (name: string) => {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return Math.max(
    5.5,
    Math.min(11, 62 / Math.max(longest, 1), name.length > 18 ? 8 : 11)
  );
};

const year = (date?: string) => date?.split("-")[0] ?? "";

const issued = (iso?: string | null) =>
  new Date(iso ?? Date.now())
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();

/** A tappable area of the card. In view mode it's just a div. */
const Region = ({
  region,
  active,
  onRegion,
  className,
  label,
  children,
}: {
  region: CardRegion;
  active?: CardRegion | null;
  onRegion?: (region: CardRegion) => void;
  className?: string;
  label: string;
  children: React.ReactNode;
}) => {
  const isActive = active === region;
  if (!onRegion) return <div className={className}>{children}</div>;

  return (
    <div
      role='button'
      tabIndex={0}
      aria-label={label}
      aria-current={isActive ? "step" : undefined}
      onClick={() => onRegion(region)}
      onKeyDown={(e) =>
        (e.key === "Enter" || e.key === " ") && onRegion(region)
      }
      className={cn(
        "relative cursor-pointer rounded-[1.5cqw] outline-none transition-shadow",
        "focus-visible:ring-[0.6cqw] focus-visible:ring-card-accent",
        isActive &&
          "ring-[0.5cqw] ring-card-accent ring-offset-[0.8cqw] ring-offset-card-paper",
        className
      )}
    >
      {children}
    </div>
  );
};

const Eq = ({ playing }: { playing?: boolean }) => (
  <span aria-hidden className='flex h-[3.2cqw] items-end gap-[0.5cqw]'>
    {[0, 1, 2, 3].map((i) => (
      <span
        key={i}
        className={cn(
          "w-[0.7cqw] origin-bottom rounded-full bg-card-ink",
          playing ? "animate-eq" : "scale-y-[0.3]"
        )}
        style={{ height: "100%", animationDelay: `${i * 0.13}s` }}
      />
    ))}
  </span>
);

export const CardFront = ({
  data,
  active,
  onRegion,
  playing,
  signatureSlot,
}: FaceProps) => {
  const reduce = useReducedMotion();
  const seed = seedFrom(data.number ?? data.username ?? data.artist.name);
  const pattern = useMemo(
    () =>
      svgDataUri(
        guillocheSvg({
          seed,
          width: 320,
          height: 512,
          color: data.artist.theme.accent,
          opacity: 0.5,
        })
      ),
    [seed, data.artist.theme.accent]
  );

  return (
    <div className='absolute inset-0 overflow-hidden rounded-card bg-card-paper text-card-ink'>
      <img
        src={pattern}
        alt=''
        aria-hidden
        className='absolute inset-0 h-full w-full object-cover'
      />

      {/* Artist band */}
      <div className='absolute inset-x-0 top-0 h-[44cqw] overflow-hidden'>
        {data.artist.imageUrl && (
          <img
            src={data.artist.imageUrl}
            alt=''
            aria-hidden
            className='h-full w-full object-cover object-top grayscale contrast-125'
          />
        )}
        <div className='absolute inset-0 bg-card-accent mix-blend-multiply' />
        <div className='absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-card-paper' />
      </div>

      <div className='relative flex h-full flex-col p-[5cqw]'>
        <header className='flex items-start justify-between'>
          <div className='min-w-0'>
            <p className='type-label text-[2.6cqw] text-card-band mix-blend-difference'>
              Fan license
            </p>
            <p
              className='type-display mt-[1cqw] line-clamp-2 text-card-band [text-shadow:0_0.4cqw_2cqw_rgba(0,0,0,0.35)]'
              style={{ fontSize: `${nameSize(data.artist.name)}cqw` }}
            >
              {data.artist.name}
            </p>
          </div>
          <span
            className={cn(
              "type-label shrink-0 rounded-full px-[2.2cqw] py-[0.9cqw] text-[2.2cqw]",
              data.artist.claimed
                ? "bg-card-accent text-card-on-accent"
                : "border-[0.3cqw] border-card-band text-card-band"
            )}
            title={
              data.artist.claimed
                ? "Claimed by the artist"
                : "Fan-made. Not affiliated with the artist."
            }
          >
            {data.artist.claimed ? "Official" : "Unofficial"}
          </span>
        </header>

        <div className='mt-auto flex gap-[4cqw]'>
          <Region
            region='photo'
            active={active}
            onRegion={onRegion}
            label='Change photo'
            className='shrink-0'
          >
            <div className='relative aspect-square w-[36cqw] overflow-hidden rounded-[3cqw] border-[1cqw] border-card-paper bg-card-ink/10 shadow-[0_2cqw_5cqw_rgba(0,0,0,0.25)]'>
              <AnimatePresence mode='popLayout'>
                {data.photoUrl ? (
                  <motion.img
                    key={data.photoUrl}
                    src={data.photoUrl}
                    alt='License photo'
                    className='h-full w-full object-cover'
                    initial={
                      reduce
                        ? false
                        : { opacity: 0, scale: 1.35, rotate: -6, y: "-30%" }
                    }
                    animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  />
                ) : (
                  <div className='type-label flex h-full items-center justify-center text-center text-[2.4cqw] opacity-50'>
                    Photo
                  </div>
                )}
              </AnimatePresence>
            </div>
          </Region>

          <dl className='flex min-w-0 flex-1 flex-col justify-end gap-[2cqw] pb-[1cqw]'>
            <div>
              <dt className='type-label text-[2.2cqw] opacity-60'>No.</dt>
              <dd className='font-mono text-[4.4cqw] font-medium tabular-nums'>
                {formatSerial(data.number)}
              </dd>
            </div>
            <div>
              <dt className='type-label text-[2.2cqw] opacity-60'>Issued</dt>
              <dd className='font-mono text-[3.4cqw]'>
                {issued(data.issuedAt)}
              </dd>
            </div>
          </dl>
        </div>

        <Region
          region='identity'
          active={active}
          onRegion={onRegion}
          label='Change name, username or city'
          className='mt-[4cqw]'
        >
          <p className='type-display truncate text-[9cqw]'>
            {data.name || onRegion ? (
              <TypedText
                value={data.name}
                placeholder='Your name'
                active={active === "identity"}
              />
            ) : (
              // Public cards never carry the full name: the handle takes the big line.
              `@${data.username ?? ""}`
            )}
          </p>
          <div className='mt-[1.5cqw] grid grid-cols-2 gap-[3cqw]'>
            <div className='min-w-0'>
              <p className='type-label text-[2.2cqw] opacity-60'>Handle</p>
              <p className='truncate font-mono text-[3.6cqw] font-medium'>
                <TypedText
                  value={data.username ? `@${data.username}` : undefined}
                  placeholder='@you'
                />
              </p>
            </div>
            <div className='min-w-0'>
              <p className='type-label text-[2.2cqw] opacity-60'>City</p>
              <p className='truncate font-mono text-[3.6cqw] font-medium'>
                <TypedText value={data.city} placeholder='Somewhere' />
              </p>
            </div>
          </div>
        </Region>

        <Region
          region='anthem'
          active={active}
          onRegion={onRegion}
          label='Change anthem'
          className='mt-[4cqw]'
        >
          <div className='flex items-center gap-[3cqw] rounded-[2.5cqw] bg-card-ink p-[2cqw] text-card-paper [perspective:400px]'>
            <div className='relative aspect-square w-[12cqw] shrink-0 overflow-hidden rounded-[1.5cqw] bg-card-paper/10'>
              <AnimatePresence mode='wait'>
                {data.anthem?.imageUrl && (
                  <motion.img
                    key={data.anthem.imageUrl}
                    src={data.anthem.imageUrl}
                    alt=''
                    className='h-full w-full object-cover'
                    initial={reduce ? false : { rotateY: -180, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 180, opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.2, 0.9, 0.25, 1] }}
                  />
                )}
              </AnimatePresence>
            </div>
            <div className='min-w-0 flex-1'>
              <p className='type-label text-[2.2cqw] text-card-accent'>
                Anthem
              </p>
              <p className='truncate text-[4cqw] font-bold leading-tight'>
                {data.anthem?.name ?? (
                  <span className='opacity-40'>Pick a song</span>
                )}
              </p>
              {data.anthem && (
                <p className='truncate font-mono text-[2.6cqw] opacity-60'>
                  {data.anthem.albumName} · {year(data.anthem.releaseDate)}
                </p>
              )}
            </div>
            <span className='text-card-accent'>
              <Eq playing={playing} />
            </span>
          </div>
        </Region>

        <Region
          region='signature'
          active={active}
          onRegion={onRegion}
          label='Sign again'
          className='mt-[3cqw]'
        >
          <div className='relative h-[16cqw]'>
            {signatureSlot ??
              (data.signaturePath ? (
                <svg
                  viewBox={`0 0 ${SIG_W} ${SIG_H}`}
                  className='absolute inset-0 h-full w-full'
                  aria-label='Signature'
                >
                  <path d={data.signaturePath} fill='currentColor' />
                </svg>
              ) : data.signatureImage ? (
                <img
                  src={data.signatureImage}
                  alt='Signature'
                  className='absolute inset-0 h-full w-full object-contain'
                />
              ) : null)}
            <div className='pointer-events-none absolute inset-x-0 bottom-[2cqw] border-b-[0.3cqw] border-dashed border-card-ink/40' />
            <p className='type-label pointer-events-none absolute bottom-0 left-0 translate-y-full pt-[0.6cqw] text-[2cqw] opacity-60'>
              Holder signature
            </p>
          </div>
        </Region>

        <p
          aria-hidden
          className='mt-[5cqw] truncate whitespace-nowrap font-mono text-[1.7cqw] uppercase tracking-[0.2em] opacity-40'
        >
          {`FanSync · ${data.artist.name} · `.repeat(6)}
        </p>
      </div>
    </div>
  );
};

export const CardBack = ({ data, url }: { data: CardData; url: string }) => {
  const seed = seedFrom(`${data.number ?? 0}-back`);
  const pattern = useMemo(
    () =>
      svgDataUri(
        guillocheSvg({
          seed,
          width: 320,
          height: 512,
          color: data.artist.theme.accent,
          opacity: 0.6,
        })
      ),
    [seed, data.artist.theme.accent]
  );
  const qr = useMemo(() => qrPath(url), [url]);

  return (
    <div className='absolute inset-0 overflow-hidden rounded-card bg-card-paper text-card-ink'>
      <img
        src={pattern}
        alt=''
        aria-hidden
        className='absolute inset-0 h-full w-full object-cover'
      />
      <div
        className='absolute inset-x-0 top-[8cqw] h-[13cqw] bg-card-ink'
        aria-hidden
      />
      <div className='relative flex h-full flex-col p-[5cqw] pt-[26cqw]'>
        <p className='type-label text-[2.4cqw] opacity-60'>License no.</p>
        <p className='type-display text-[16cqw] tabular-nums'>
          {formatSerial(data.number)}
        </p>

        <div className='mt-[4cqw] flex items-end gap-[4cqw]'>
          <div className='rounded-[2cqw] bg-white p-[2.5cqw] shadow-[0_1cqw_3cqw_rgba(0,0,0,0.15)]'>
            <svg
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              className='block w-[34cqw]'
              shapeRendering='crispEdges'
              aria-label={`QR code linking to ${url}`}
            >
              <path d={qr.d} fill='#0B0B08' />
            </svg>
          </div>
          <p className='pb-[1cqw] text-[3.4cqw] font-medium leading-snug'>
            This card certifies that <strong>@{data.username ?? "you"}</strong>{" "}
            is fan <strong>{formatLicenseNumber(data.number)}</strong> of{" "}
            <strong>{data.artist.name}</strong>.
          </p>
        </div>

        <div className='mt-auto space-y-[2cqw]'>
          <p className='font-mono text-[2.2cqw] leading-relaxed opacity-70'>
            {data.artist.claimed
              ? `Official FanSync license, claimed by ${data.artist.name}.`
              : `Fan-made collectible. Not affiliated with or endorsed by ${data.artist.name}. No cash value.`}
          </p>
          <div className='flex items-center justify-between'>
            <span className='type-display text-[6cqw]'>FanSync</span>
            <span className='type-label text-[2cqw] opacity-60'>
              by Everyone
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
