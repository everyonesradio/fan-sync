/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect } from "react";

// ** Third-Party Imports
import { Loader2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

const Dashboard = () => {
  const router = useRouter();
  const me = api.dashboard.me.useQuery(undefined, { retry: false });
  const logout = api.dashboard.logout.useMutation({
    onSuccess: () => void router.replace("/dashboard/login"),
  });

  useEffect(() => {
    if (me.isSuccess && !me.data) void router.replace("/dashboard/login");
    if (me.data?.artists.length === 1)
      void router.replace(`/dashboard/${me.data.artists[0].slug}`);
  }, [me.isSuccess, me.data, router]);

  return (
    <Page>
      <Meta title='Artist dashboard' noindex />
      <div className='mx-auto max-w-3xl px-5 pt-6 sm:px-8'>
        {!me.data ? (
          <div className='grid place-items-center py-32'>
            <Loader2 className='h-8 w-8 animate-spin text-ash' />
          </div>
        ) : (
          <>
            <p className='type-label text-volt'>Signed in as {me.data.email}</p>
            <h1 className='type-display mt-1 text-5xl'>Your artists</h1>
            {me.data.artists.length === 0 && (
              <p className='mt-6 text-ash'>
                This email isn&apos;t on any artist team anymore. Ask a teammate
                to add you.
              </p>
            )}
            <ul className='mt-8 grid gap-3 sm:grid-cols-2'>
              {me.data.artists.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={`/dashboard/${a.slug}`}
                    className='panel flex items-center gap-4 p-4 hover:border-ash'
                  >
                    {a.imageUrl && (
                      <img
                        src={a.imageUrl}
                        alt=''
                        className='h-14 w-14 rounded-full object-cover'
                      />
                    )}
                    <span className='flex-1'>
                      <span className='block font-semibold'>{a.name}</span>
                      <span className='font-mono text-sm text-ash'>
                        {a.licenseCount.toLocaleString()} licenses
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <button
              type='button'
              className='btn-ghost mt-10'
              onClick={() => logout.mutate()}
            >
              Sign out
            </button>
          </>
        )}
      </div>
    </Page>
  );
};

export default Dashboard;
