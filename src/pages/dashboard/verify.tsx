// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect, useRef } from "react";

// ** Third-Party Imports
import { Loader2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

/** Reads the one-time token from #t=…, trades it for a session cookie, forgets it. */
const Verify = () => {
  const router = useRouter();
  const verify = api.dashboard.verifyLogin.useMutation({
    onSuccess: () => void router.replace("/dashboard"),
  });
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("t");
    history.replaceState(null, "", window.location.pathname);
    if (token) verify.mutate({ token });
  }, [verify]);

  return (
    <Page>
      <Meta title='Signing in' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8 text-center'>
        {verify.error || (!verify.isPending && !verify.isSuccess) ? (
          <>
            <p className='type-display text-4xl'>Link didn&apos;t work</p>
            <p className='mt-3 text-ash'>
              {verify.error?.message ??
                "Open the sign-in link from your email on this device."}
            </p>
            <Link href='/dashboard/login' className='btn-primary mt-6'>
              Send a new link
            </Link>
          </>
        ) : (
          <div className='grid place-items-center gap-3 py-6'>
            <Loader2 className='h-8 w-8 animate-spin text-ash' />
            <p className='text-ash'>Signing you in…</p>
          </div>
        )}
      </div>
    </Page>
  );
};

export default Verify;
