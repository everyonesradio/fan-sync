/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import { useRouter } from "next/router";
import React from "react";

// ** Third-Party Imports
import { Loader2, Lock } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { PrivatePlayer } from "@/components/listens/PrivatePlayer";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

/** A private listen for one person. Never indexed, never cached. */
const ListenPage = () => {
  const router = useRouter();
  const key = typeof router.query.key === "string" ? router.query.key : "";
  const q = api.listens.open.useQuery(
    { key },
    { enabled: !!key, retry: false }
  );
  const play = api.listens.play.useMutation();
  const progress = api.listens.progress.useMutation();

  return (
    <Page>
      <Meta title='Private listen' noindex />
      <div className='mx-auto max-w-2xl px-5 pt-6 sm:px-8'>
        {q.isLoading || !key ? (
          <div className='grid place-items-center py-32'>
            <Loader2 className='h-8 w-8 animate-spin text-ash' />
          </div>
        ) : !q.data ? (
          <div className='panel p-8 text-center'>
            <p className='type-display text-3xl'>Link not found</p>
            <p className='mt-3 text-ash'>{q.error?.message}</p>
          </div>
        ) : (
          <>
            <div className='flex items-center gap-4'>
              {q.data.artist.imageUrl && (
                <img
                  src={q.data.artist.imageUrl}
                  alt=''
                  className='h-14 w-14 rounded-full object-cover'
                />
              )}
              <div>
                <p
                  className='type-label'
                  style={{ color: q.data.artist.theme.accent }}
                >
                  {q.data.artist.name} · Private listen
                </p>
                <h1 className='type-display text-5xl'>{q.data.listen.title}</h1>
              </div>
            </div>
            <p className='mt-4 flex items-center gap-2 text-sm text-ash'>
              <Lock className='h-4 w-4' /> For {q.data.recipient} only. The team
              sees who listened.
              {q.data.expiresAt &&
                ` Works until ${new Date(q.data.expiresAt).toLocaleDateString(undefined, { dateStyle: "medium" })}.`}
              {q.data.playsLeft != null && ` ${q.data.playsLeft} plays left.`}
            </p>
            {q.data.listen.note && (
              <p
                className='mt-6 border-l-4 pl-4 text-lg text-bone/90'
                style={{ borderColor: q.data.artist.theme.accent }}
              >
                {q.data.listen.note}
              </p>
            )}
            <div className='mt-8'>
              {q.data.state !== "ok" ? (
                <div className='panel p-6'>
                  <p className='font-semibold'>{q.data.message}</p>
                </div>
              ) : (
                <PrivatePlayer
                  tracks={q.data.listen.tracks}
                  accent={q.data.artist.theme.accent}
                  start={async (trackId) => {
                    const r = await play.mutateAsync({ key, trackId });
                    void q.refetch();
                    return r;
                  }}
                  report={(playId, sec, duration) =>
                    progress.mutate({ key, playId, sec, duration })
                  }
                />
              )}
            </div>
          </>
        )}
      </div>
    </Page>
  );
};

export default ListenPage;
