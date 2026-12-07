// ** React/Next.js Imports
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import type { LegalDoc } from "@/content/legal/types";

import Meta from "./Meta";
import { Page } from "./shell/Layout";

export const LegalPage = ({ doc, path }: { doc: LegalDoc; path: string }) => (
  <Page>
    <Meta title={doc.title} path={path} />
    <article className='mx-auto max-w-3xl px-5 pt-6 sm:px-8'>
      {doc.draft && (
        <p className='mb-6 rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-sm'>
          Draft for legal review. Not yet in force.
        </p>
      )}
      <h1 className='type-display text-6xl sm:text-7xl'>{doc.title}</h1>
      <p className='type-label mt-3 text-ash'>Updated {doc.updated}</p>

      <div className='panel mt-8 p-6'>
        <p className='type-label text-volt'>The short version</p>
        <ul className='mt-3 list-disc space-y-1.5 pl-5'>
          {doc.summary.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>

      <nav
        className='mt-8 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ash'
        aria-label='Sections'
      >
        {doc.sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className='hover:text-bone'>
            {s.heading}
          </a>
        ))}
      </nav>

      {doc.sections.map((s) => (
        <section key={s.id} id={s.id} className='mt-10 scroll-mt-8'>
          <h2 className='text-2xl font-bold'>{s.heading}</h2>
          {s.body.map((p) => (
            <p key={p} className='mt-3 leading-relaxed text-bone/85'>
              {p}
            </p>
          ))}
          {s.list && (
            <ul className='mt-3 list-disc space-y-1.5 pl-5 text-bone/85'>
              {s.list.map((li) => (
                <li key={li}>{li}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  </Page>
);
