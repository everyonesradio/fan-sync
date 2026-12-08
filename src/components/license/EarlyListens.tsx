// ** React/Next.js Imports
import React from "react";

// ** Custom Components, Hooks, Utils, etc.
import { PrivatePlayer } from "@/components/listens/PrivatePlayer";
import { api } from "@/utils/trpc";

/** Early listens the artist opened to fans. Lives behind the fan's manage link. */
export const EarlyListens = ({
  id,
  token,
  artistName,
  accent,
}: {
  id: string;
  token: string;
  artistName: string;
  accent: string;
}) => {
  const utils = api.useUtils();
  const q = api.listens.fanListens.useQuery({ id, token }, { retry: false });
  const play = api.listens.fanPlay.useMutation();
  const progress = api.listens.fanProgress.useMutation({
    onSuccess: () => void utils.licenses.history.invalidate(),
  });
  if (!q.data?.length) return null;
  return (
    <section className='space-y-6'>
      {q.data.map((l) => (
        <div key={l.id}>
          <p className='type-label' style={{ color: accent }}>
            Early listen from {artistName}
          </p>
          <p className='type-display mt-1 text-3xl'>{l.title}</p>
          {l.note && <p className='mt-2 text-ash'>{l.note}</p>}
          <p className='mt-1 text-sm text-ash'>
            Not out yet. Just for license holders, so keep it to yourself.
          </p>
          <div className='mt-3'>
            <PrivatePlayer
              tracks={l.tracks}
              accent={accent}
              start={(trackId) =>
                play.mutateAsync({ id, token, listenId: l.id, trackId })
              }
              report={(playId, sec, duration) =>
                progress.mutate({ id, token, playId, sec, duration })
              }
            />
          </div>
        </div>
      ))}
    </section>
  );
};
