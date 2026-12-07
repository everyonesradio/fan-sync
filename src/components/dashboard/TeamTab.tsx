// ** React/Next.js Imports
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { api, type RouterOutputs } from "@/utils/trpc";

type Overview = RouterOutputs["dashboard"]["overview"];

export const TeamTab = ({ data, me }: { data: Overview; me?: string }) => {
  const utils = api.useUtils();
  const [email, setEmail] = useState("");
  const set = api.dashboard.setOwner.useMutation({
    onSuccess: () => {
      setEmail("");
      void utils.dashboard.overview.invalidate();
    },
  });
  const slug = data.artist.slug;
  return (
    <div className='max-w-xl space-y-6'>
      <p className='text-ash'>
        Everyone here can sign in, see fans and export the list. Each person
        signs in with their own email.
      </p>
      <ul className='panel divide-y divide-graphite'>
        {data.artist.owners.map((o) => (
          <li key={o} className='flex items-center gap-3 p-4'>
            <span className='flex-1 break-all'>
              {o}
              {o === me && <span className='ml-2 text-ash'>(you)</span>}
            </span>
            <button
              type='button'
              className='text-sm text-ash hover:text-signal'
              disabled={set.isPending}
              onClick={() => set.mutate({ slug, email: o, add: false })}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form
        className='flex flex-wrap gap-2'
        onSubmit={(e) => {
          e.preventDefault();
          set.mutate({ slug, email, add: true });
        }}
      >
        <input
          className='field h-11 max-w-xs'
          type='email'
          required
          placeholder='teammate@label.com'
          aria-label='Teammate email'
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className='btn-primary h-11' disabled={set.isPending}>
          Add
        </button>
      </form>
      {set.error && <p className='text-sm text-signal'>{set.error.message}</p>}
    </div>
  );
};
