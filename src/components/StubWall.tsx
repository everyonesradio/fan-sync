// ** React/Next.js Imports
import React from "react";

// ** Third-Party Imports
import { BadgeCheck } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { api, type RouterOutputs } from "@/utils/trpc";

type Theme = { accent: string; ink: string; paper: string };
type StubData = RouterOutputs["stubs"]["forLicense"]["stubs"][number];

const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString(undefined, { timeZone: "UTC", ...opts });

/** One show, printed as a ticket in the artist's colors. */
export const Stub = ({ stub, theme }: { stub: StubData; theme: Theme }) => (
  <div
    className='relative flex overflow-hidden rounded-xl'
    style={{ background: theme.paper, color: theme.ink }}
  >
    <div
      className='flex w-16 shrink-0 flex-col items-center justify-center py-3'
      style={{ background: theme.accent }}
    >
      <span className='type-label text-[10px]'>
        {day(stub.date, { month: "short" })}
      </span>
      <span className='type-display text-3xl leading-none'>
        {day(stub.date, { day: "numeric" })}
      </span>
      <span className='font-mono text-[10px]'>
        {day(stub.date, { year: "numeric" })}
      </span>
    </div>
    {/* Perforation between the date and the venue. */}
    <div
      aria-hidden
      className='w-0 border-l-2 border-dashed opacity-40'
      style={{ borderColor: theme.ink }}
    />
    <div className='min-w-0 flex-1 px-3 py-3'>
      <p className='truncate font-semibold leading-tight'>{stub.venue}</p>
      <p className='truncate text-sm opacity-70'>
        {[stub.city, stub.country].filter(Boolean).join(", ")}
      </p>
      {stub.opener && (
        <p className='mt-1 truncate font-mono text-xs opacity-70'>
          Opened with {stub.opener}
        </p>
      )}
    </div>
    {stub.verified && (
      <BadgeCheck
        className='absolute right-2 top-2 h-4 w-4'
        aria-label='Checked in at the door'
      />
    )}
  </div>
);

/** Shows on a license. Renders nothing until the fan adds a show. */
export const StubWall = ({
  licenseId,
  theme,
  className,
}: {
  licenseId: string;
  theme: Theme;
  className?: string;
}) => {
  const q = api.stubs.forLicense.useQuery({ id: licenseId });
  if (!q.data?.stubs.length) return null;
  const { stats, stubs } = q.data;
  return (
    <section className={className}>
      <h2 className='type-display text-3xl'>Shows</h2>
      <dl className='mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-sm'>
        <div className='flex gap-2'>
          <dt className='text-ash'>Been to</dt>
          <dd>{stats.count}</dd>
        </div>
        {stats.first && (
          <div className='flex gap-2'>
            <dt className='text-ash'>First</dt>
            <dd>{day(stats.first, { month: "short", year: "numeric" })}</dd>
          </div>
        )}
        {stats.topSong && (
          <div className='flex min-w-0 gap-2'>
            <dt className='text-ash'>Heard live most</dt>
            <dd className='truncate'>
              {stats.topSong.name} ×{stats.topSong.times}
            </dd>
          </div>
        )}
      </dl>
      <ul className='mt-4 grid gap-3 sm:grid-cols-2'>
        {stubs.map((s) => (
          <li key={s.id}>
            <Stub stub={s} theme={theme} />
          </li>
        ))}
      </ul>
    </section>
  );
};
