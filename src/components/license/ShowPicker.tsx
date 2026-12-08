// ** React/Next.js Imports
import React, { useMemo, useState } from "react";

// ** Third-Party Imports
import { Check, Plus } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

/** "I was there": the fan ticks the shows they went to, from their manage link. */
export const ShowPicker = ({
  id,
  token,
  artistName,
}: {
  id: string;
  token: string;
  artistName: string;
}) => {
  const utils = api.useUtils();
  const shows = api.stubs.shows.useQuery({ id, token }, { retry: false });
  const [q, setQ] = useState("");
  const set = api.stubs.set.useMutation({
    onSuccess: () => {
      void utils.stubs.shows.invalidate();
      void utils.licenses.history.invalidate();
      void utils.stubs.forLicense.invalidate();
    },
  });

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = shows.data ?? [];
    return needle
      ? all.filter((s) =>
          `${s.venue} ${s.city} ${s.date.slice(0, 4)}`
            .toLowerCase()
            .includes(needle)
        )
      : all;
  }, [shows.data, q]);

  if (!shows.data?.length) return null;
  const claimed = shows.data.filter((s) => s.claimed).length;

  return (
    <section>
      <p className='type-label text-ash'>Shows you&apos;ve been to</p>
      <p className='mt-1 text-sm text-ash'>
        Tick the {artistName} shows you were at. Each one shows up on your
        license.
        {claimed > 0 && `${claimed} so far.`}
      </p>
      <input
        className='field mt-3 h-11'
        placeholder='Search venue, city or year'
        aria-label='Search shows'
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul className='panel mt-3 max-h-96 divide-y divide-graphite overflow-y-auto'>
        {list.map((s) => (
          <li key={s.id}>
            <button
              type='button'
              className='flex w-full items-center gap-3 p-3 text-left hover:bg-graphite/30'
              aria-pressed={s.claimed}
              disabled={set.isPending}
              onClick={() =>
                set.mutate({ id, token, showId: s.id, claimed: !s.claimed })
              }
            >
              <span className='w-24 shrink-0 font-mono text-xs text-ash'>
                {new Date(s.date).toLocaleDateString(undefined, {
                  timeZone: "UTC",
                  dateStyle: "medium",
                })}
              </span>
              <span className='min-w-0 flex-1'>
                <span className='block truncate font-semibold'>{s.venue}</span>
                <span className='block truncate text-sm text-ash'>
                  {s.city}
                </span>
              </span>
              <span
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-sm",
                  s.claimed
                    ? "border-volt bg-volt text-void"
                    : "border-graphite text-ash"
                )}
              >
                {s.claimed ? (
                  <>
                    <Check className='h-4 w-4' /> I was there
                  </>
                ) : (
                  <>
                    <Plus className='h-4 w-4' /> I was there
                  </>
                )}
              </span>
            </button>
          </li>
        ))}
        {!list.length && <li className='p-4 text-ash'>No shows match.</li>}
      </ul>
      {set.error && (
        <p className='mt-2 text-sm text-signal'>{set.error.message}</p>
      )}
    </section>
  );
};
