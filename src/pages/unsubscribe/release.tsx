// ** React/Next.js Imports
import { useRouter } from "next/router";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

/** A button, not an automatic action: mail scanners open links too. */
const ReleaseUnsubscribe = () => {
  const { query } = useRouter();
  const remove = api.releases.unsubscribe.useMutation();
  const signupId = typeof query.s === "string" ? query.s : "";
  const key = typeof query.k === "string" ? query.k : "";

  return (
    <Page>
      <Meta title='Remove me from this release' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8 text-center'>
        {remove.isSuccess ? (
          <>
            <p className='type-display text-4xl'>Done.</p>
            <p className='mt-3 text-ash'>
              You won&apos;t get an email about this release.
            </p>
          </>
        ) : (
          <>
            <p className='type-display text-4xl'>Remove me</p>
            <p className='mt-3 text-ash'>
              Stop the release-day email for this one. Your license and other
              settings stay as they are.
            </p>
            {remove.error && (
              <p className='mt-3 text-sm text-signal'>{remove.error.message}</p>
            )}
            <button
              type='button'
              className='btn-primary mt-6'
              disabled={!signupId || remove.isPending}
              onClick={() => remove.mutate({ signupId, key })}
            >
              Remove me
            </button>
          </>
        )}
      </div>
    </Page>
  );
};

export default ReleaseUnsubscribe;
