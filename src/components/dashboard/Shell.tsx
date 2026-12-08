// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React from "react";

// ** Third-Party Imports
import { Loader2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

export type DashboardTab = { key: string; label: string };

/** Tabs live in ?tab=, so every view has a URL a teammate can open. */
export function useTab(tabs: DashboardTab[]) {
  const { query } = useRouter();
  const tab = typeof query.tab === "string" ? query.tab : tabs[0].key;
  return tabs.some((t) => t.key === tab) ? tab : tabs[0].key;
}

export const DashboardShell = ({
  slug,
  name,
  tabs,
  tab,
  children,
}: {
  slug: string;
  name?: string;
  tabs: DashboardTab[];
  tab: string;
  children: React.ReactNode;
}) => {
  const router = useRouter();
  const logout = api.dashboard.logout.useMutation({
    onSuccess: () => void router.replace("/dashboard/login"),
  });
  return (
    <Page>
      <Meta title={name ? `${name} · Dashboard` : "Dashboard"} noindex />
      <div className='mx-auto max-w-6xl px-5 pt-4 sm:px-8'>
        <div className='flex flex-wrap items-end justify-between gap-4'>
          <div>
            <Link
              href='/dashboard'
              className='type-label text-ash hover:text-bone'
            >
              Dashboard
            </Link>
            <h1 className='type-display mt-1 break-words text-5xl sm:text-6xl'>
              {name ?? "…"}
            </h1>
          </div>
          <div className='flex gap-2'>
            <Link href={`/a/${slug}`} className='btn-ghost h-10'>
              Public page
            </Link>
            <button
              type='button'
              className='btn-ghost h-10'
              onClick={() => logout.mutate()}
            >
              Sign out
            </button>
          </div>
        </div>
        <nav
          aria-label='Dashboard sections'
          className='-mx-5 mt-6 flex gap-1 overflow-x-auto border-b border-graphite px-5 sm:mx-0 sm:px-0'
        >
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={{ pathname: `/dashboard/${slug}`, query: { tab: t.key } }}
              shallow
              aria-current={t.key === tab ? "page" : undefined}
              className={cn(
                "-mb-px whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold",
                t.key === tab
                  ? "border-volt text-bone"
                  : "border-transparent text-ash hover:text-bone"
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className='pt-8'>{children}</div>
      </div>
    </Page>
  );
};

export const Spinner = () => (
  <div className='grid place-items-center py-24'>
    <Loader2 className='h-8 w-8 animate-spin text-ash' />
  </div>
);

export const Stat = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) => (
  <div className='panel p-5'>
    <p className='type-label text-ash'>{label}</p>
    <p className='type-display mt-2 text-5xl'>
      {typeof value === "number" ? value.toLocaleString() : value}
    </p>
    {hint && <p className='mt-1 text-sm text-ash'>{hint}</p>}
  </div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className='rounded-2xl border border-dashed border-graphite p-8 text-center text-ash'>
    {children}
  </p>
);
