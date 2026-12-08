// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { BrandingTab } from "@/components/dashboard/BrandingTab";
import { CircleTab } from "@/components/dashboard/CircleTab";
import { FansTab } from "@/components/dashboard/FansTab";
import { ListensTab } from "@/components/dashboard/ListensTab";
import { OverviewTab } from "@/components/dashboard/OverviewTab";
import { ReleasesTab } from "@/components/dashboard/ReleasesTab";
import {
  DashboardShell,
  type DashboardTab,
  Spinner,
  useTab,
} from "@/components/dashboard/Shell";
import { ShowsTab } from "@/components/dashboard/ShowsTab";
import { TeamTab } from "@/components/dashboard/TeamTab";
import { api } from "@/utils/trpc";

const TABS: DashboardTab[] = [
  { key: "overview", label: "Overview" },
  { key: "fans", label: "Fans" },
  { key: "releases", label: "Releases" },
  { key: "shows", label: "Shows" },
  { key: "listens", label: "Private listens" },
  { key: "circle", label: "Inner Circle" },
  { key: "look", label: "Card look" },
  { key: "team", label: "Team" },
];

const ArtistDashboard = () => {
  const router = useRouter();
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const tab = useTab(TABS);
  const me = api.dashboard.me.useQuery(undefined, { retry: false });
  const overview = api.dashboard.overview.useQuery(
    { slug },
    { enabled: !!slug && !!me.data, retry: false }
  );

  useEffect(() => {
    if (me.isSuccess && !me.data) void router.replace("/dashboard/login");
  }, [me.isSuccess, me.data, router]);

  const data = overview.data;

  return (
    <DashboardShell slug={slug} name={data?.artist.name} tabs={TABS} tab={tab}>
      {overview.error ? (
        <div className='panel mx-auto max-w-md p-8 text-center'>
          <p className='type-display text-3xl'>Not on your account</p>
          <p className='mt-3 text-ash'>{overview.error.message}</p>
          <Link href='/dashboard' className='btn-ghost mt-6'>
            Your artists
          </Link>
        </div>
      ) : !data ? (
        <Spinner />
      ) : tab === "fans" ? (
        <FansTab slug={slug} />
      ) : tab === "circle" ? (
        <CircleTab slug={slug} />
      ) : tab === "listens" ? (
        <ListensTab slug={slug} />
      ) : tab === "shows" ? (
        <ShowsTab slug={slug} name={data.artist.name} />
      ) : tab === "releases" ? (
        <ReleasesTab slug={slug} />
      ) : tab === "look" ? (
        <BrandingTab data={data} />
      ) : tab === "team" ? (
        <TeamTab data={data} me={me.data?.email} />
      ) : (
        <OverviewTab data={data} />
      )}
    </DashboardShell>
  );
};

export default ArtistDashboard;
