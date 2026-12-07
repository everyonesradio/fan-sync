// ** React/Next.js Imports
import { useRouter } from "next/router";
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

const perks = [
  [
    "Official badge",
    "Your page and every license on it switch from Unofficial to Official.",
  ],
  [
    "Your fan list",
    "Fans who opt in to hear from you, with where they are and what they picked.",
  ],
  [
    "Custom activation",
    "A license design for a release or tour, stamps for shows and pre-saves.",
  ],
];

const ForArtists = () => {
  const { query } = useRouter();
  const [email, setEmail] = useState("");
  const [artistName, setArtistName] = useState(
    typeof query.artist === "string" ? query.artist : ""
  );
  const [note, setNote] = useState("");
  const add = api.waitlist.add.useMutation();

  return (
    <Page>
      <Meta
        title='For artists'
        description='Claim your FanSync page, make fan licenses official and run a custom activation.'
        path='/artists'
      />
      <div className='mx-auto grid max-w-6xl gap-12 px-5 pt-6 sm:px-8 lg:grid-cols-2'>
        <div>
          <p className='type-label text-volt'>For artists & teams</p>
          <h1 className='type-display mt-3 text-6xl sm:text-8xl'>
            Make it official.
          </h1>
          <p className='mt-5 max-w-md text-lg text-bone/80'>
            Fans can already make licenses for any artist. They&apos;re marked
            unofficial until you claim the page. Talk to us and we&apos;ll set
            up a FanSync activation for you.
          </p>
          <ul className='mt-10 space-y-6'>
            {perks.map(([t, b]) => (
              <li key={t} className='border-l-2 border-volt pl-4'>
                <p className='font-bold'>{t}</p>
                <p className='text-ash'>{b}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className='panel self-start p-6 sm:p-8'>
          {add.isSuccess ? (
            <div className='py-10 text-center'>
              <p className='type-display text-5xl'>Got it.</p>
              <p className='mt-3 text-ash'>{add.data.message}</p>
            </div>
          ) : (
            <form
              className='space-y-4'
              onSubmit={(e) => {
                e.preventDefault();
                add.mutate({
                  email,
                  role: "artist",
                  artistName,
                  note: note || undefined,
                });
              }}
            >
              <p className='type-display text-4xl'>Let&apos;s talk</p>
              <label className='block'>
                <span className='type-label mb-1.5 block text-ash'>
                  Artist or project
                </span>
                <input
                  className='field'
                  required
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                />
              </label>
              <label className='block'>
                <span className='type-label mb-1.5 block text-ash'>
                  Your email
                </span>
                <input
                  className='field'
                  type='email'
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className='block'>
                <span className='type-label mb-1.5 block text-ash'>
                  What are you planning? (optional)
                </span>
                <textarea
                  className='field h-28 py-3'
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              {add.error && (
                <p className='text-sm text-signal'>{add.error.message}</p>
              )}
              <button className='btn-primary w-full' disabled={add.isPending}>
                Send
              </button>
              <p className='text-xs text-ash'>
                We reply within a few days. We verify you speak for the artist
                before claiming a page.
              </p>
            </form>
          )}
        </div>
      </div>
    </Page>
  );
};

export default ForArtists;
