// ** React/Next.js Imports
import React, { useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { api, type RouterOutputs } from "@/utils/trpc";

type Overview = RouterOutputs["dashboard"]["overview"];
type Role = Overview["role"];

export const TeamTab = ({ data, me }: { data: Overview; me?: string }) => {
  const utils = api.useUtils();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const set = api.dashboard.setMember.useMutation({
    onSuccess: () => {
      setEmail("");
      void utils.dashboard.overview.invalidate();
    },
  });
  const slug = data.artist.slug;
  const isOwner = data.role === "owner";

  return (
    <div className='max-w-xl space-y-6'>
      <p className='text-ash'>
        Everyone here can see fans and export the list. Owners can also change
        the team. Each person signs in with their own email.
      </p>
      <ul className='panel divide-y divide-graphite'>
        {data.team.map((m) => (
          <li key={m.email} className='flex items-center gap-3 p-4'>
            <span className='min-w-0 flex-1'>
              <span className='block break-all'>
                {m.email}
                {m.email === me && <span className='ml-2 text-ash'>(you)</span>}
              </span>
              <span className='type-label text-ash'>
                {m.role}
                {m.joined ? "" : " · hasn't signed in yet"}
              </span>
            </span>
            {isOwner && (
              <button
                type='button'
                className='text-sm text-ash hover:text-signal'
                disabled={set.isPending}
                onClick={() => set.mutate({ slug, email: m.email, add: false })}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {isOwner ? (
        <form
          className='flex flex-wrap gap-2'
          onSubmit={(e) => {
            e.preventDefault();
            set.mutate({ slug, email, add: true, role });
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
          <select
            className='field h-11 w-auto'
            aria-label='Role'
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            <option value='member'>Member</option>
            <option value='owner'>Owner</option>
          </select>
          <button className='btn-primary h-11' disabled={set.isPending}>
            Add
          </button>
        </form>
      ) : (
        <p className='text-sm text-ash'>Ask an owner to add someone.</p>
      )}
      {set.error && <p className='text-sm text-signal'>{set.error.message}</p>}
    </div>
  );
};
