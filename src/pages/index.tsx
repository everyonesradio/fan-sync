// ** React/Next.js Imports
import Link from "next/link";
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { ArtistSearch } from "@/components/ArtistSearch";
import { type DeckCard, LicenseDeck } from "@/components/landing/LicenseDeck";
import { FloatingLicense } from "@/components/license";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import {
  DEMO_SAMPLE_ID,
  DEMO_THEMES,
  demoAvatar,
  demoCard,
} from "@/fixtures/demo";

const fan = (
  n: number,
  artist: string,
  theme: (typeof DEMO_THEMES)[number]["theme"],
  who: { name: string; user: string; city: string; hue: number },
  claimed = false
): DeckCard => ({
  data: demoCard({
    id: `DEMO${n}`,
    number: n,
    name: who.name,
    username: who.user,
    city: who.city,
    photoUrl: demoAvatar(who.hue),
    artist: { name: artist, imageUrl: null, claimed, theme },
  }),
  caption: `Fan #${n.toLocaleString("en-US")} of ${artist} · ${who.city}`,
});

const DECK: DeckCard[] = [
  { data: demoCard(), caption: "Fan #1,204 of SGaWD · Lagos" },
  fan(88, "Tems", DEMO_THEMES[2].theme, {
    name: "Kemi A.",
    user: "kemi.wav",
    city: "London",
    hue: 200,
  }),
  fan(
    4410,
    "Kaytranada",
    DEMO_THEMES[3].theme,
    { name: "Jules M.", user: "julesm", city: "Montréal", hue: 290 },
    true
  ),
  fan(312, "Little Simz", DEMO_THEMES[4].theme, {
    name: "Theo R.",
    user: "theo.r",
    city: "Toronto",
    hue: 120,
  }),
];

/** What every license carries. The editorial strip from the v0 redesign. */
const SPECS = [
  ["Number", "Yours for good. Fan #12 beats fan #12,000."],
  ["Anthem", "The song that made you a fan, on the card."],
  ["Signature", "Signed with your finger, inked in their color."],
  ["Colors", "Pulled from the artist's photo. No two artists match."],
] as const;

const STEPS = [
  [
    "Pick anyone",
    "Search any artist on Spotify. Their colors and photo become your card.",
  ],
  [
    "Build it live",
    "Photo, name, anthem, signature. The card fills in as you go.",
  ],
  [
    "Get it stamped",
    "Your number is stamped on, then post it, print it, keep it.",
  ],
] as const;

const Home = () => (
  <Page>
    <Meta />
    <section className='relative mx-auto grid max-w-6xl items-center gap-10 px-5 pt-6 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:pt-12'>
      <div className='relative z-10'>
        <p className='type-label text-volt'>Fan licenses for any artist</p>
        <h1 className='type-display mt-4 text-[16vw] sm:text-8xl lg:text-[7.5rem]'>
          Prove
          <br />
          you were
          <br />
          <span className='text-volt'>there first.</span>
        </h1>
        <p className='mt-6 max-w-md text-lg text-bone/80'>
          Pick an artist. Add your photo, your anthem and your signature. Get a
          numbered license you can post, print and keep.
        </p>
        <ArtistSearch
          className='mt-8 max-w-xl'
          placeholder='Who are you a fan of?'
        />
        <p className='mt-3 text-sm text-ash'>
          Or{" "}
          <Link
            href='/explore'
            className='text-bone underline decoration-graphite underline-offset-4 hover:decoration-volt'
          >
            see what other fans made
          </Link>
          .
        </p>
      </div>

      <LicenseDeck cards={DECK} className='mx-auto w-full max-w-[560px]' />
    </section>

    {/* What a license carries, around the real thing. */}
    <section
      aria-labelledby='specs-title'
      className='mx-auto mt-24 max-w-6xl px-5 sm:px-8'
    >
      <h2 id='specs-title' className='type-label text-ash'>
        On every license
      </h2>
      <div className='mt-6 grid items-center gap-10 border-y border-graphite py-10 md:grid-cols-[minmax(0,320px)_1fr] md:gap-14'>
        <div className='mx-auto w-full max-w-[280px]'>
          <FloatingLicense data={demoCard()} id={DEMO_SAMPLE_ID} />
          <p className='type-label mt-4 text-center text-ash'>
            Drag to turn it
          </p>
        </div>
        <dl className='grid gap-px overflow-hidden rounded-2xl border border-graphite bg-graphite sm:grid-cols-2'>
          {SPECS.map(([label, value]) => (
            <div key={label} className='bg-void p-6'>
              <dt className='type-label text-volt'>{label}</dt>
              <dd className='type-display mt-3 text-xl leading-tight sm:text-2xl'>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    <section
      aria-labelledby='steps-title'
      className='mx-auto mt-20 max-w-6xl px-5 sm:px-8'
    >
      <h2 id='steps-title' className='type-label text-ash'>
        How it works
      </h2>
      <ol className='mt-8 grid gap-10 md:grid-cols-3 md:gap-8'>
        {STEPS.map(([title, body], i) => (
          <li key={title}>
            <p className='type-label text-volt'>
              {String(i + 1).padStart(2, "0")}
            </p>
            <p className='type-display mt-3 text-4xl'>{title}</p>
            <p className='mt-2 max-w-xs text-ash'>{body}</p>
          </li>
        ))}
      </ol>
    </section>

    <section className='mx-auto mt-20 max-w-6xl px-5 sm:px-8'>
      <div className='flex flex-col gap-6 rounded-2xl bg-volt p-8 text-void sm:flex-row sm:items-end sm:justify-between sm:p-10'>
        <div>
          <p className='type-label'>For artists & teams</p>
          <p className='type-display mt-2 text-4xl sm:text-6xl'>
            Run your next release here.
          </p>
          <p className='mt-3 max-w-lg font-medium'>
            A release page fans sign up on, an early listen only licensed fans
            can play, presale codes for your most active fans, and a release-day
            email. You see who showed up.
          </p>
        </div>
        <Link
          href='/artists'
          className='btn h-12 shrink-0 bg-void px-6 text-bone'
        >
          Talk to us →
        </Link>
      </div>
    </section>
  </Page>
);

export default Home;
