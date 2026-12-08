/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import type { GetServerSideProps, InferGetServerSidePropsType } from "next";
import Link from "next/link";
import React, { useState } from "react";

// ** Third-Party Imports
import { ArrowUpRight, Check } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { cardVars } from "@/components/license";
import Meta from "@/components/Meta";
import { ReleaseCountdown } from "@/components/ReleaseCountdown";
import { Page } from "@/components/shell/Layout";
import { loadRelease } from "@/server/loaders";
import type { PublicRelease } from "@/server/services/releases";
import { api } from "@/utils/trpc";

export const getServerSideProps: GetServerSideProps<{
  release: PublicRelease;
}> = async ({ params, res }) => {
  const release = await loadRelease(
    String(params?.slug),
    String(params?.release)
  );
  if (!release) return { notFound: true };
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300"
  );
  return { props: { release } };
};

const day = (iso: string, tz: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    dateStyle: "long",
    timeZone: tz,
  });

const ReleasePage = ({
  release,
}: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const artist = release.artist!;
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const signUp = api.releases.signUp.useMutation();
  const out = release.out;

  return (
    <Page>
      <Meta
        title={`${release.title} by ${artist.name}`}
        description={
          out
            ? `Listen to ${release.title} by ${artist.name}.`
            : `${release.title} by ${artist.name} is out ${day(release.releaseAt, release.timezone)}. Get told the moment it drops.`
        }
        image={release.coverUrl ?? undefined}
        path={`/a/${artist.slug}/r/${release.slug}`}
      />
      <section
        className='relative isolate overflow-hidden'
        style={cardVars(artist.theme)}
      >
        {release.coverUrl && (
          <img
            src={release.coverUrl}
            alt=''
            className='absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-40 blur-3xl'
          />
        )}
        <div className='absolute inset-0 -z-10 bg-gradient-to-b from-void/40 via-void/70 to-void' />
        <div className='mx-auto grid max-w-5xl items-center gap-10 px-5 pb-16 pt-10 sm:px-8 md:grid-cols-[minmax(0,420px)_1fr] md:pt-20'>
          <div className='mx-auto w-full max-w-[420px]'>
            {release.coverUrl ? (
              <img
                src={release.coverUrl}
                alt={`${release.title} cover`}
                className='aspect-square w-full rounded-2xl object-cover shadow-2xl shadow-void'
              />
            ) : (
              <div className='grid aspect-square w-full place-items-center rounded-2xl bg-card-accent text-card-ink'>
                <span className='type-display px-6 text-center text-5xl'>
                  {release.title}
                </span>
              </div>
            )}
          </div>
          <div className='space-y-6'>
            <div>
              <Link
                href={`/a/${artist.slug}`}
                className='type-label text-card-accent hover:underline'
              >
                {artist.name}
              </Link>
              <h1 className='type-display mt-2 break-words text-6xl sm:text-7xl'>
                {release.title}
              </h1>
              <p className='mt-2 font-mono text-sm uppercase text-bone/70'>
                {release.kind} ·{" "}
                {out
                  ? "Out now"
                  : `Out ${day(release.releaseAt, release.timezone)}`}
              </p>
            </div>

            {out ? (
              <ul className='grid gap-2 sm:max-w-sm'>
                {release.links.map((l) => (
                  <li key={l.service}>
                    <a
                      href={`/api/listen/${release.id}/${l.service}`}
                      className='flex h-14 items-center justify-between rounded-full border border-graphite bg-carbon/80 px-6 font-semibold transition-colors hover:border-card-accent'
                    >
                      {l.label}
                      <span className='flex items-center gap-1 text-sm text-ash'>
                        Listen <ArrowUpRight className='h-4 w-4' />
                      </span>
                    </a>
                  </li>
                ))}
                {release.links.length === 0 && (
                  <li className='text-ash'>Links are on their way.</li>
                )}
              </ul>
            ) : signUp.isSuccess ? (
              <div className='panel max-w-md space-y-3 p-6'>
                <p className='flex items-center gap-2 font-semibold'>
                  <Check className='h-5 w-5 text-card-accent' /> You&apos;re on
                  the list.
                </p>
                <p className='text-ash'>
                  We&apos;ll email {email} once, the day it&apos;s out.
                </p>
                {signUp.data.hasLicense ? (
                  <p className='text-sm text-ash'>
                    It&apos;s on your {artist.name} license history too.
                  </p>
                ) : (
                  <Link
                    href={`/a/${artist.slug}/new`}
                    className='btn h-11 bg-card-accent px-5 text-card-ink'
                  >
                    Make your {artist.name} license
                  </Link>
                )}
              </div>
            ) : (
              <>
                <ReleaseCountdown at={release.releaseAt} />
                <form
                  className='flex max-w-md flex-col gap-2 sm:flex-row'
                  onSubmit={(e) => {
                    e.preventDefault();
                    signUp.mutate({ releaseId: release.id, email, honeypot });
                  }}
                >
                  <input
                    type='text'
                    tabIndex={-1}
                    autoComplete='off'
                    aria-hidden
                    className='hidden'
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                  <input
                    className='field h-12 sm:flex-1'
                    type='email'
                    required
                    autoComplete='email'
                    placeholder='you@example.com'
                    aria-label='Your email'
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <button
                    className='btn h-12 bg-card-accent px-6 text-card-ink'
                    disabled={signUp.isPending}
                  >
                    Tell me when it&apos;s out
                  </button>
                </form>
                <p className='max-w-md text-sm text-bone/60'>
                  One email on release day, nothing else. Got a license? Use the
                  same email and it lands on your history.
                </p>
                {signUp.error && (
                  <p className='text-sm text-signal'>{signUp.error.message}</p>
                )}
              </>
            )}
            {!artist.claimed && (
              <p className='text-xs text-bone/50'>
                Fan-made page. Not affiliated with {artist.name}.
              </p>
            )}
          </div>
        </div>
      </section>
    </Page>
  );
};

export default ReleasePage;
