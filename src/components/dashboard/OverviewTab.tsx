// ** React/Next.js Imports
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import type { RouterOutputs } from "@/utils/trpc";

import { Stat } from "./Shell";

type Overview = RouterOutputs["dashboard"]["overview"];

export const OverviewTab = ({ data }: { data: Overview }) => {
  const { totals, weekly, artist } = data;
  const peak = Math.max(1, ...weekly);
  const rate = totals.total
    ? Math.round((totals.optedIn / totals.total) * 100)
    : 0;
  return (
    <div className='space-y-6'>
      {!artist.claimed && (
        <p className='rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-sm'>
          Your public page still says unofficial. We switch it to official once
          setup is done.
        </p>
      )}
      <div className='grid gap-4 sm:grid-cols-3'>
        <Stat label='Licenses' value={totals.total} />
        <Stat
          label='Opted in'
          value={totals.optedIn}
          hint={`${rate}% said yes to hearing from you`}
        />
        <Stat label='On explore' value={totals.onExplore} />
      </div>
      <section className='panel p-5'>
        <p className='type-label text-ash'>New licenses, last 12 weeks</p>
        <div
          className='mt-6 flex h-40 items-end gap-1.5'
          role='img'
          aria-label={`Weekly new licenses: ${weekly.join(", ")}`}
        >
          {weekly.map((n, i) => (
            <div
              key={i}
              className='flex h-full flex-1 flex-col items-center justify-end gap-2'
            >
              <span className='font-mono text-[10px] text-ash'>{n || ""}</span>
              <div
                className='w-full rounded-t bg-volt'
                style={{
                  height: `${(n / peak) * 100}%`,
                  minHeight: n ? 4 : 1,
                  opacity: n ? 1 : 0.2,
                }}
              />
            </div>
          ))}
        </div>
        <div className='mt-2 flex justify-between font-mono text-[10px] text-ash'>
          <span>12 weeks ago</span>
          <span>This week</span>
        </div>
      </section>
    </div>
  );
};
