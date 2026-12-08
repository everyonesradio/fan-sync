// ** React/Next.js Imports
import React, { useEffect, useState } from "react";

/** Days, hours, minutes to release. Renders on the client to avoid a clock mismatch. */
export const ReleaseCountdown = ({ at }: { at: string }) => {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return <div className='h-[76px]' />;
  const ms = Math.max(0, new Date(at).getTime() - now);
  const parts = [
    { v: Math.floor(ms / 86_400_000), l: "days" },
    { v: Math.floor(ms / 3_600_000) % 24, l: "hours" },
    { v: Math.floor(ms / 60_000) % 60, l: "min" },
  ];
  return (
    <div className='flex gap-3' aria-label='Time until release'>
      {parts.map((p) => (
        <div
          key={p.l}
          className='min-w-[72px] rounded-xl border border-bone/20 bg-void/40 px-3 py-2 text-center backdrop-blur'
        >
          <p className='type-display text-4xl tabular-nums'>
            {String(p.v).padStart(2, "0")}
          </p>
          <p className='type-label text-bone/60'>{p.l}</p>
        </div>
      ))}
    </div>
  );
};
