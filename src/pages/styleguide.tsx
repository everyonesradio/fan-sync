// ** React/Next.js Imports
import Link from "next/link";
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { LicenseCard, type CardData } from "@/components/license";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { DEMO_THEMES, demoCard } from "@/fixtures/demo";
import { contrast } from "@/lib/color";

const TOKENS = [
  ["void", "#0B0B08", "Page ground"],
  ["carbon", "#16160F", "Panels, inputs"],
  ["graphite", "#2A2A22", "Lines, idle borders"],
  ["ash", "#8A897F", "Secondary text, labels"],
  ["bone", "#F4F3EC", "Primary text"],
  [
    "volt",
    "#DAE100",
    "FanSync's one loud color: primary action, focus, progress",
  ],
  ["signal", "#FF4D2E", "Stamp ink, errors, destructive"],
];

const Section = ({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  children: React.ReactNode;
}) => (
  <section id={id} className='mt-20 scroll-mt-8'>
    <p className='type-label text-volt'>{kicker}</p>
    <h2 className='type-display mt-1 text-5xl'>{title}</h2>
    <div className='mt-8'>{children}</div>
  </section>
);

const empty: CardData = {
  number: null,
  artist: demoCard().artist,
};

const Styleguide = () => {
  const [flipped, setFlipped] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [stamp, setStamp] = useState(0);

  return (
    <Page>
      <Meta title='Design system' noindex />
      <div className='mx-auto max-w-6xl px-5 sm:px-8'>
        <p className='type-label text-ash'>FanSync design system · v1</p>
        <h1 className='type-display mt-3 text-7xl sm:text-9xl'>
          The issuing office.
        </h1>
        <p className='mt-5 max-w-2xl text-lg text-bone/80'>
          The interface is a quiet, dark counter with mono labels. The card is
          the only loud object on screen and it wears the artist&apos;s colors.
          Everything else gets out of its way. Read{" "}
          <code className='font-mono text-volt'>docs/design-system.md</code> for
          the rules.
        </p>
        <nav className='mt-8 flex flex-wrap gap-2 text-sm'>
          {[
            "tokens",
            "type",
            "card",
            "states",
            "themes",
            "controls",
            "voice",
          ].map((s) => (
            <a
              key={s}
              href={`#${s}`}
              className='rounded-full border border-graphite px-3 py-1.5 hover:border-ash'
            >
              {s}
            </a>
          ))}
          <Link
            href='/a/demo/new'
            className='rounded-full bg-volt px-3 py-1.5 font-semibold text-void'
          >
            Try the builder →
          </Link>
        </nav>

        <Section id='tokens' kicker='01' title='Interface tokens'>
          <ul className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {TOKENS.map(([name, hex, use]) => (
              <li key={name} className='panel overflow-hidden'>
                <div className='h-20' style={{ background: hex }} />
                <div className='p-4'>
                  <p className='font-bold'>{name}</p>
                  <p className='font-mono text-sm text-ash'>
                    {hex} · on void {contrast(hex, "#0B0B08").toFixed(1)}:1
                  </p>
                  <p className='mt-1 text-sm text-bone/80'>{use}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id='type' kicker='02' title='Type'>
          <div className='space-y-6'>
            <div className='panel p-6'>
              <p className='type-label text-ash'>
                Display · Archivo, width 68%, 850, caps
              </p>
              <p className='type-display mt-2 text-7xl'>Fan #1,204</p>
            </div>
            <div className='panel p-6'>
              <p className='type-label text-ash'>Body · Archivo 400–700</p>
              <p className='mt-2 max-w-xl text-lg'>
                Pick an artist. Add your photo, your anthem and your signature.
              </p>
            </div>
            <div className='panel p-6'>
              <p className='type-label text-ash'>
                Label · IBM Plex Mono, caps, +14% tracking
              </p>
              <p className='type-label mt-2 text-base text-bone'>
                Holder signature · No. 001204 · Issued 07 Dec 2026
              </p>
            </div>
          </div>
        </Section>

        <Section id='card' kicker='03' title='The card'>
          <div className='grid items-start gap-10 md:grid-cols-[340px_1fr]'>
            <div>
              <LicenseCard
                data={demoCard()}
                laminated
                flipped={flipped}
                playing={playing}
                stamped={stamp % 2 === 1}
                url='https://fansync.app/license/DEM00001204'
              />
              <div className='mt-4 flex flex-wrap gap-2'>
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => setFlipped((f) => !f)}
                >
                  Flip
                </button>
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? "Stop" : "Play"} anthem
                </button>
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => setStamp((s) => s + 1)}
                >
                  Stamp
                </button>
              </div>
            </div>
            <dl className='grid gap-4 sm:grid-cols-2'>
              {[
                [
                  "Paper",
                  "Tinted from the artist photo. Text clears 7:1 on it.",
                ],
                [
                  "Guilloche",
                  "Security linework, seeded from the license number. No two cards match.",
                ],
                [
                  "Artist band",
                  "Photo in grayscale, multiplied with the accent. Always reads as the artist's color.",
                ],
                [
                  "Ink",
                  "Near-black in the artist's hue. Name, data, signature.",
                ],
                [
                  "Laminate",
                  "Holo foil + glare that follow the pointer. Only after issue: it's earned.",
                ],
                [
                  "Stamp",
                  "Signal-red ISSUED, slammed in with a hard spring. The one loud motion.",
                ],
                [
                  "Back",
                  "Big serial, QR to the license, the not-affiliated line in plain words.",
                ],
                [
                  "2D",
                  "Same card, no tilt or flip. Reduced motion, weak devices, or by choice.",
                ],
              ].map(([t, b]) => (
                <div key={t} className='border-l-2 border-graphite pl-4'>
                  <dt className='font-bold'>{t}</dt>
                  <dd className='text-sm text-ash'>{b}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>

        <Section id='states' kicker='04' title='Card states'>
          <div className='grid grid-cols-2 gap-6 md:grid-cols-4'>
            {[
              ["Empty", empty],
              [
                "Filling in",
                {
                  ...demoCard(),
                  number: null,
                  anthem: null,
                  signaturePath: null,
                  city: "",
                },
              ],
              ["Complete", { ...demoCard(), number: null }],
              ["Issued · public", { ...demoCard(), name: undefined }],
            ].map(([label, data]) => (
              <div key={label as string}>
                <LicenseCard
                  data={data as CardData}
                  flat
                  laminated={label === "Issued · public"}
                  onRegion={
                    label === "Filling in" ? () => undefined : undefined
                  }
                  active={label === "Filling in" ? "identity" : null}
                />
                <p className='type-label mt-3 text-ash'>{label as string}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id='themes' kicker='05' title='Artist themes'>
          <p className='mb-6 max-w-2xl text-ash'>
            On first pick we sample the artist photo (48×48), bucket colors, and
            favor frequent and saturated ones. The hue becomes accent, ink,
            paper and glow. Gray or monochrome photos fall back to House.
          </p>
          <div className='grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5'>
            {DEMO_THEMES.map(({ name, theme }) => (
              <div key={name}>
                <LicenseCard
                  data={demoCard({
                    artist: {
                      name,
                      imageUrl: null,
                      claimed: name === "Moss",
                      theme,
                    },
                  })}
                  flat
                />
                <div className='mt-3 flex gap-1'>
                  {Object.values(theme).map((c) => (
                    <span
                      key={c}
                      className='h-4 flex-1 rounded'
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id='controls' kicker='06' title='Controls'>
          <div className='panel flex flex-wrap items-center gap-3 p-6'>
            <button type='button' className='btn-primary'>
              Issue my license
            </button>
            <button type='button' className='btn-ghost'>
              Back
            </button>
            <button type='button' className='btn-primary' disabled>
              Disabled
            </button>
            <input className='field max-w-xs' placeholder='Field' />
            <span className='type-label rounded-full border border-volt bg-volt px-3 py-2 text-void'>
              Step · active
            </span>
            <span className='type-label rounded-full border border-graphite px-3 py-2 text-ash'>
              Step · idle
            </span>
          </div>
        </Section>

        <Section id='voice' kicker='07' title='Voice'>
          <div className='grid gap-4 md:grid-cols-2'>
            {[
              [
                "Say",
                "Issue my license · Pick your anthem · Sign it · Fan #1,204 of SGaWD",
              ],
              [
                "Don't say",
                "Submit · Proceed · Unlock exclusive perks · Join the revolution",
              ],
              [
                "Errors",
                'Say what happened and what to do: "That photo is over 8 MB."',
              ],
              [
                "Honesty",
                "Every unclaimed page and card says fan-made, in plain words, on the card itself.",
              ],
            ].map(([t, b]) => (
              <div key={t} className='panel p-5'>
                <p className='type-label text-volt'>{t}</p>
                <p className='mt-2'>{b}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </Page>
  );
};

export default Styleguide;
