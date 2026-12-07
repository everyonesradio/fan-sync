// ** React/Next.js Imports
import { useRouter } from "next/router";
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

const Lost = () => {
  const { query } = useRouter();
  const [email, setEmail] = useState("");
  const [artist, setArtist] = useState("");
  const resend = api.licenses.resendLink.useMutation();
  const slug = artist || (typeof query.artist === "string" ? query.artist : "");

  return (
    <Page>
      <Meta title='Lost your link?' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8'>
        {resend.isSuccess ? (
          <>
            <p className='type-display text-4xl'>Check your email.</p>
            <p className='mt-3 text-ash'>
              If there&apos;s a license for that address, a fresh link is on its
              way. The old one stops working.
            </p>
          </>
        ) : (
          <form
            className='space-y-4'
            onSubmit={(e) => {
              e.preventDefault();
              resend.mutate({ email, artistSlug: slug });
            }}
          >
            <p className='type-display text-4xl'>Lost your link?</p>
            <p className='text-ash'>
              We&apos;ll email a new private link to the address on your
              license.
            </p>
            <input
              className='field'
              type='email'
              required
              placeholder='you@example.com'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              className='field'
              required
              placeholder='Artist page, e.g. sgawd'
              value={slug}
              onChange={(e) => setArtist(e.target.value)}
            />
            {resend.error && (
              <p className='text-sm text-signal'>{resend.error.message}</p>
            )}
            <button className='btn-primary w-full' disabled={resend.isPending}>
              Send me a link
            </button>
          </form>
        )}
      </div>
    </Page>
  );
};

export default Lost;
