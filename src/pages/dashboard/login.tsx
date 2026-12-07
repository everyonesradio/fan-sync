// ** React/Next.js Imports
import Link from "next/link";
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

const Login = () => {
  const [email, setEmail] = useState("");
  const login = api.dashboard.requestLogin.useMutation();

  return (
    <Page>
      <Meta title='Artist sign in' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8'>
        {login.isSuccess ? (
          <>
            <p className='type-label text-volt'>Check your email</p>
            <p className='type-display mt-1 text-4xl'>Link sent.</p>
            <p className='mt-3 text-ash'>
              If {email} is on an artist team, a sign-in link is on its way. It
              works once, for 20 minutes.
            </p>
          </>
        ) : (
          <form
            className='space-y-4'
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate({ email });
            }}
          >
            <p className='type-label text-volt'>Artist dashboard</p>
            <p className='type-display text-4xl'>Sign in</p>
            <p className='text-ash'>
              Use the email your team gave us when we set up your page. No
              password: we email you a link.
            </p>
            <input
              className='field'
              type='email'
              required
              autoComplete='email'
              placeholder='you@label.com'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {login.error && (
              <p className='text-sm text-signal'>{login.error.message}</p>
            )}
            <button className='btn-primary w-full' disabled={login.isPending}>
              Email me a link
            </button>
            <p className='text-sm text-ash'>
              Not set up yet?{" "}
              <Link href='/artists' className='text-bone underline'>
                Talk to the team
              </Link>{" "}
              about a FanSync activation.
            </p>
          </form>
        )}
      </div>
    </Page>
  );
};

export default Login;
