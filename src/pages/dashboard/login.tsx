// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

/** Mock sign-in until Clerk: type the email your team gave us. */
const Login = () => {
  const router = useRouter();
  const utils = api.useUtils();
  const [email, setEmail] = useState("");
  const auth = api.dashboard.auth.useQuery();
  const signIn = api.dashboard.signIn.useMutation({
    onSuccess: async () => {
      await utils.dashboard.me.invalidate();
      void router.push("/dashboard");
    },
  });
  const closed = auth.data && !auth.data.enabled;

  return (
    <Page>
      <Meta title='Artist sign in' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8'>
        <form
          className='space-y-4'
          onSubmit={(e) => {
            e.preventDefault();
            signIn.mutate({ email });
          }}
        >
          <p className='type-label text-volt'>Artist dashboard</p>
          <p className='type-display text-4xl'>Sign in</p>
          {closed ? (
            <p className='text-ash'>
              Artist sign-in isn&apos;t open on this site yet. Your team will
              hear from us when it is.
            </p>
          ) : (
            <>
              <p className='text-ash'>
                Use the email your team gave us when we set up your page.
              </p>
              <p className='rounded-xl border border-graphite px-4 py-3 text-sm text-ash'>
                Test sign-in: no password or email check yet. Real accounts are
                coming.
              </p>
              <input
                className='field'
                type='email'
                required
                autoComplete='email'
                placeholder='you@label.com'
                aria-label='Email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {signIn.error && (
                <p className='text-sm text-signal'>{signIn.error.message}</p>
              )}
              <button
                className='btn-primary w-full'
                disabled={signIn.isPending}
              >
                Sign in
              </button>
            </>
          )}
          <p className='text-sm text-ash'>
            Not set up yet?{" "}
            <Link href='/artists' className='text-bone underline'>
              Talk to the team
            </Link>{" "}
            about a FanSync activation.
          </p>
        </form>
      </div>
    </Page>
  );
};

export default Login;
