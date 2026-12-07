// ** React/Next.js Imports
import Link from "next/link";

/** The FanSync mark: a tiny license with a volt stripe. */
export const Wordmark = ({ className = "" }: { className?: string }) => (
  <Link
    href='/'
    className={`group inline-flex items-center gap-2.5 ${className}`}
    aria-label='FanSync home'
  >
    <span
      aria-hidden
      className='relative h-7 w-[18px] overflow-hidden rounded-[4px] bg-bone transition-transform duration-300 group-hover:-rotate-6'
    >
      <span className='absolute inset-x-0 top-[5px] h-[5px] bg-volt' />
      <span className='absolute bottom-[4px] left-[3px] h-[2px] w-[9px] rounded bg-void/40' />
    </span>
    <span className='type-display text-[26px] leading-none tracking-tight'>
      FanSync
    </span>
  </Link>
);
