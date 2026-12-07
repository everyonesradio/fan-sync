// ** React/Next.js Imports
import Link from "next/link";
import React from "react";

// ** Third-Party Imports
import { motion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { ArtistSearch } from "@/components/ArtistSearch";
import { FloatingLicense, LicenseCard } from "@/components/license";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import {
  DEMO_SAMPLE_ID,
  DEMO_THEMES,
  demoAvatar,
  demoCard,
} from "@/fixtures/demo";

const fan = [
  {
    theme: DEMO_THEMES[2].theme,
    artist: "Tems",
    name: "Kemi A.",
    user: "kemi.wav",
    city: "London",
    n: 88,
    hue: 200,
    rotate: -9,
    x: "-38%",
  },
  {
    theme: DEMO_THEMES[1].theme,
    artist: "SGaWD",
    name: "Ada Okafor",
    user: "adaokafor",
    city: "Lagos",
    n: 1204,
    hue: 20,
    rotate: 0,
    x: "0%",
  },
  {
    theme: DEMO_THEMES[3].theme,
    artist: "Kaytranada",
    name: "Jules M.",
    user: "julesm",
    city: "Montréal",
    n: 4410,
    hue: 290,
    rotate: 9,
    x: "38%",
  },
];

const Home = () => (
  <Page>
    <Meta />
    <section className='relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-6 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-14'>
      <div className='relative z-10'>
        <p className='type-label text-volt'>Fan licenses for any artist</p>
        <h1 className='type-display mt-4 text-[17vw] sm:text-8xl lg:text-[8.5rem]'>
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

      <div
        className='relative mx-auto h-[420px] w-full max-w-[520px] sm:h-[520px]'
        aria-hidden
      >
        {fan.map((c, i) => (
          <motion.div
            key={c.artist}
            className='absolute left-1/2 top-1/2 w-[46%] max-w-[240px]'
            style={{ zIndex: i === 1 ? 3 : 1 }}
            initial={{ opacity: 0, x: "-50%", y: "-40%", rotate: 0 }}
            animate={{
              opacity: 1,
              x: `calc(-50% + ${c.x})`,
              y: i === 1 ? "-54%" : "-46%",
              rotate: c.rotate,
            }}
            transition={{
              type: "spring",
              stiffness: 90,
              damping: 14,
              delay: 0.15 + i * 0.08,
            }}
          >
            {i === 1 ? (
              // The sample card, floating: its faces come from the share-image
              // renderer, so it matches what fans actually post.
              <FloatingLicense data={demoCard()} id={DEMO_SAMPLE_ID} />
            ) : (
              <LicenseCard
                data={demoCard({
                  number: c.n,
                  name: c.name,
                  username: c.user,
                  city: c.city,
                  photoUrl: demoAvatar(c.hue),
                  artist: {
                    name: c.artist,
                    imageUrl: null,
                    claimed: i === 2,
                    theme: c.theme,
                  },
                })}
                flat
              />
            )}
          </motion.div>
        ))}
      </div>
    </section>

    <section className='mx-auto mt-24 max-w-6xl px-5 sm:px-8'>
      <ol className='grid gap-px overflow-hidden rounded-2xl border border-graphite bg-graphite sm:grid-cols-3'>
        {[
          [
            "01",
            "Pick anyone",
            "Search any artist on Spotify. Their colors and photo become your card.",
          ],
          [
            "02",
            "Build it live",
            "Photo, name, anthem, signature. The card fills in as you go.",
          ],
          [
            "03",
            "Get it stamped",
            "Your number is yours for good. Fan #12 beats fan #12,000.",
          ],
        ].map(([n, title, body]) => (
          <li key={n} className='bg-void p-6'>
            <p className='type-label text-volt'>{n}</p>
            <p className='type-display mt-3 text-3xl'>{title}</p>
            <p className='mt-2 text-ash'>{body}</p>
          </li>
        ))}
      </ol>
    </section>

    <section className='mx-auto mt-16 max-w-6xl px-5 sm:px-8'>
      <div className='flex flex-col gap-6 rounded-2xl bg-volt p-8 text-void sm:flex-row sm:items-end sm:justify-between sm:p-10'>
        <div>
          <p className='type-label'>For artists & teams</p>
          <p className='type-display mt-2 text-4xl sm:text-6xl'>
            Your fans are already here.
          </p>
          <p className='mt-3 max-w-lg font-medium'>
            Claim your page to make licenses official, see who your fans are and
            where they live, and run a custom FanSync activation for a release
            or tour.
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
