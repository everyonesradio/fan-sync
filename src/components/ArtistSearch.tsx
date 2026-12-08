/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import { useRouter } from "next/router";
import React, { useId, useState } from "react";

// ** Third-Party Imports
import { track } from "@vercel/analytics";
import { Loader2, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { useDebounced } from "@/hooks/useDebounced";
import { formatFollowers } from "@/lib/slug";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

type Props = { autoFocus?: boolean; className?: string; placeholder?: string };

export const ArtistSearch = ({
  autoFocus,
  className,
  placeholder = "Search any artist",
}: Props) => {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const [picking, setPicking] = useState<string | null>(null);
  const query = useDebounced(q.trim(), 250);

  const { data, isFetching, error } = api.artists.search.useQuery(
    { q: query },
    {
      enabled: query.length >= 2,
      staleTime: 60_000,
      placeholderData: (prev) => prev,
    }
  );
  const ensure = api.artists.ensure.useMutation();
  const results = query.length >= 2 ? (data ?? []) : [];

  const pick = async (spotifyId: string, name: string) => {
    setPicking(spotifyId);
    track("artist_picked", { artist: name });
    try {
      const { slug } = await ensure.mutateAsync({ spotifyId });
      await router.push(`/a/${slug}/new`);
    } catch {
      setPicking(null);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = results[cursor];
      if (r) void pick(r.spotifyId, r.name);
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      <label className='relative block'>
        <span className='sr-only'>Search for an artist</span>
        <Search
          aria-hidden
          className='pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ash'
        />
        <input
          type='search'
          role='combobox'
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={
            results[cursor] ? `${listId}-${cursor}` : undefined
          }
          autoFocus={autoFocus}
          autoComplete='off'
          spellCheck={false}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className='h-16 w-full rounded-full border border-graphite bg-carbon pl-14 pr-14 text-lg text-bone outline-none transition-[border-color,box-shadow] placeholder:text-ash focus:border-volt focus:shadow-[0_0_0_6px_rgba(218,225,0,0.12)]'
        />
        {isFetching && (
          <Loader2
            aria-hidden
            className='absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-ash'
          />
        )}
      </label>

      <AnimatePresence>
        {(results.length > 0 || (error && query.length >= 2)) && (
          <motion.ul
            id={listId}
            role='listbox'
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className='panel absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-[60vh] overflow-auto p-2 shadow-lift'
          >
            {error && (
              <li className='px-4 py-3 text-sm text-ash'>{error.message}</li>
            )}
            {results.map((r, i) => (
              <li
                key={r.spotifyId}
                id={`${listId}-${i}`}
                role='option'
                aria-selected={i === cursor}
                onMouseEnter={() => setCursor(i)}
                onClick={() => void pick(r.spotifyId, r.name)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    void pick(r.spotifyId, r.name);
                  }
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-4 rounded-xl px-3 py-2.5 transition-colors",
                  i === cursor && "bg-graphite"
                )}
              >
                <span className='h-12 w-12 shrink-0 overflow-hidden rounded-full bg-graphite'>
                  {r.imageUrl && (
                    <img
                      src={r.imageUrl}
                      alt=''
                      className='h-full w-full object-cover'
                      loading='lazy'
                    />
                  )}
                </span>
                <span className='min-w-0 flex-1'>
                  <span className='block truncate font-bold text-bone'>
                    {r.name}
                  </span>
                  <span className='type-label block truncate text-ash'>
                    {formatFollowers(r.followers)} followers
                    {r.genres[0] ? ` · ${r.genres[0]}` : ""}
                  </span>
                </span>
                {picking === r.spotifyId ? (
                  <Loader2 className='h-4 w-4 animate-spin text-volt' />
                ) : (
                  <span
                    className={cn(
                      "type-label text-volt opacity-0 transition-opacity",
                      i === cursor && "opacity-100"
                    )}
                  >
                    Make license →
                  </span>
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};
