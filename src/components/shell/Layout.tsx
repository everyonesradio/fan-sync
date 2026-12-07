// ** React/Next.js Imports
import Link from "next/link";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { cn } from "@lib/utils";

import { Wordmark } from "./Wordmark";

export const SiteHeader = ({ className }: { className?: string }) => (
  <header
    className={cn(
      "relative z-20 flex items-center justify-between px-5 py-4 sm:px-8",
      className
    )}
  >
    <Wordmark />
    <nav className='flex items-center gap-1 text-sm font-semibold sm:gap-2'>
      <Link
        href='/explore'
        className='rounded-full px-3 py-2 text-bone/80 transition-colors hover:bg-carbon hover:text-bone'
      >
        Explore
      </Link>
      <Link
        href='/artists'
        className='rounded-full px-3 py-2 text-bone/80 transition-colors hover:bg-carbon hover:text-bone'
      >
        For artists
      </Link>
    </nav>
  </header>
);

export const SiteFooter = () => (
  <footer className='mt-24 border-t border-graphite px-5 py-10 text-sm text-ash sm:px-8'>
    <div className='mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-end sm:justify-between'>
      <div className='space-y-2'>
        <p className='type-label text-bone'>FanSync · by Everyone</p>
        <p className='max-w-sm'>
          Fan licenses are fan-made. Artists aren&apos;t affiliated unless their
          page says official.
        </p>
      </div>
      <nav className='flex flex-wrap gap-x-5 gap-y-2'>
        <Link href='/explore' className='hover:text-bone'>
          Explore
        </Link>
        <Link href='/artists' className='hover:text-bone'>
          For artists
        </Link>
        <Link href='/privacy' className='hover:text-bone'>
          Privacy
        </Link>
        <Link href='/terms' className='hover:text-bone'>
          Terms
        </Link>
        <Link href='/lost' className='hover:text-bone'>
          Lost your link?
        </Link>
        <Link href='/dashboard' className='hover:text-bone'>
          Artist sign in
        </Link>
      </nav>
    </div>
  </footer>
);

export const Page = ({
  children,
  bare,
}: {
  children: React.ReactNode;
  bare?: boolean;
}) => (
  <div className='flex min-h-dvh flex-col'>
    <SiteHeader />
    {/* clip, not hidden: the 3D card's canvas overhangs without breaking sticky. */}
    <main className='flex-1 overflow-x-clip'>{children}</main>
    {!bare && <SiteFooter />}
  </div>
);
