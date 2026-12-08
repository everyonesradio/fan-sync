// ** React/Next.js Imports
import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import React, { useEffect, useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { FloatingLicense, fromLicense } from "@/components/license";
import { TierBadges } from "@/components/license/InnerCircle";
import Meta from "@/components/Meta";
import { ReleaseStrip } from "@/components/ReleaseStrip";
import { ReportButton } from "@/components/ReportButton";
import { ShareSheet } from "@/components/ShareSheet";
import { Page } from "@/components/shell/Layout";
import { StubWall } from "@/components/StubWall";
import { useFlatMode } from "@/hooks/useFlatMode";
import { formatLicenseNumber } from "@/lib/slug";
import { publicLicense, type PublicLicense } from "@/server/services/licenses";

import prisma from "@lib/prisma";

export const getServerSideProps: GetServerSideProps<{
  license: PublicLicense;
  base: string;
}> = async ({ params, res }) => {
  const id = String(params?.id);
  if (!/^[A-Z]{3}\d{8}$/.test(id)) return { notFound: true };
  const fan = await prisma.fan.findUnique({
    where: { uuid: id },
    include: { artist: true },
  });
  if (!fan || fan.hidden || !fan.artist) return { notFound: true };
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300"
  );
  return {
    props: {
      license: JSON.parse(
        JSON.stringify(publicLicense(fan, fan.artist))
      ) as PublicLicense,
      base: process.env.NEXT_PUBLIC_BASE_URL ?? "",
    },
  };
};

const LicensePage = ({
  license,
  base,
}: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const [flipped, setFlipped] = useState(false);
  const [owner, setOwner] = useState(false);
  const { flat } = useFlatMode();
  const artist = license.artist!;
  const number = formatLicenseNumber(license.number);

  useEffect(() => {
    setOwner(!!localStorage.getItem(`fansync:edit:${license.id}`));
  }, [license.id]);

  return (
    <Page>
      <Meta
        title={`@${license.username}, fan ${number} of ${artist.name}`}
        description={`${artist.name} fan license ${number}. Anthem: ${license.anthem?.name ?? "—"}. Make yours on FanSync.`}
        image={`${base}/api/og/license/${license.id}?format=og`}
        path={`/license/${license.id}`}
      />
      <div className='mx-auto grid max-w-5xl items-center gap-10 px-5 pt-4 sm:px-8 md:grid-cols-[minmax(0,380px)_1fr] md:gap-16 md:pt-12'>
        <div className='mx-auto w-[min(78vw,360px)] md:w-full'>
          <FloatingLicense
            data={fromLicense(license)}
            id={license.id}
            flipped={flipped}
            flat={flat}
            url={`${base}/license/${license.id}`}
          />
          <div className='mt-4 flex justify-center'>
            <button
              type='button'
              className='type-label text-ash hover:text-bone'
              onClick={() => setFlipped((f) => !f)}
            >
              {flipped ? "Show front" : "Flip card"}
            </button>
          </div>
        </div>

        <div>
          <p className='type-label' style={{ color: artist.theme.accent }}>
            {artist.claimed ? "Official license" : "Fan-made license"}
          </p>
          <h1 className='type-display mt-2 text-5xl sm:text-7xl'>
            @{license.username} is fan {number} of{" "}
            <Link
              href={`/a/${artist.slug}`}
              className='underline decoration-graphite decoration-4 underline-offset-8 hover:decoration-[var(--fs-volt)]'
            >
              {artist.name}
            </Link>
          </h1>
          {license.anthem && (
            <p className='mt-4 text-lg text-bone/80'>
              Anthem:{" "}
              <a
                href={license.anthem.trackUrl}
                target='_blank'
                rel='noreferrer'
                className='font-semibold text-bone underline decoration-graphite underline-offset-4 hover:decoration-[var(--fs-volt)]'
              >
                {license.anthem.name} ↗
              </a>
            </p>
          )}

          <TierBadges
            licenseId={license.id}
            accent={artist.theme.accent}
            className='mt-5'
          />

          <ShareSheet
            id={license.id}
            artistName={artist.name}
            number={license.number}
            className='mt-8'
          />

          <div className='mt-10 flex flex-wrap items-center gap-3'>
            <Link href={`/a/${artist.slug}/new`} className='btn-ghost'>
              Make your own {artist.name} license
            </Link>
            {owner && (
              <Link
                href={`/license/${license.id}/manage`}
                className='btn-ghost'
              >
                Manage
              </Link>
            )}
          </div>
          <StubWall
            licenseId={license.id}
            theme={artist.theme}
            className='mt-12'
          />
          <ReleaseStrip
            artistSlug={artist.slug}
            title={`New from ${artist.name}`}
            className='mt-12'
          />

          <div className='mt-10 flex items-center gap-4'>
            <ReportButton id={license.id} />
            {!artist.claimed && (
              <p className='text-xs text-ash'>
                Not affiliated with {artist.name}.
              </p>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
};

export default LicensePage;
