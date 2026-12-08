// ** React/Next.js Imports
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";

// ** Third-Party Imports
import { Download, Loader2, Trash2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { fromLicense, LicenseCard } from "@/components/license";
import { EarlyListens } from "@/components/license/EarlyListens";
import { InnerCircle } from "@/components/license/InnerCircle";
import { ShowPicker } from "@/components/license/ShowPicker";
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { formatLicenseNumber } from "@/lib/slug";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

/** Reads the edit token from #t=… (email link) or this device, then forgets the hash. */
function useEditToken(id?: string) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    const key = `fansync:edit:${id}`;
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get(
      "t"
    );
    if (fromHash) {
      localStorage.setItem(key, fromHash);
      history.replaceState(null, "", window.location.pathname);
    }
    setToken(fromHash ?? localStorage.getItem(key));
  }, [id]);
  return token;
}

const Manage = () => {
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : undefined;
  const token = useEditToken(id);
  const utils = api.useUtils();
  const [confirm, setConfirm] = useState("");

  const q = api.licenses.manage.useQuery(
    { id: id!, token: token! },
    { enabled: !!id && !!token, retry: false }
  );
  const history = api.licenses.history.useQuery(
    { id: id!, token: token! },
    { enabled: !!id && !!token && !!q.data, retry: false }
  );
  const update = api.licenses.update.useMutation({
    onSuccess: () => utils.licenses.manage.invalidate(),
  });
  const del = api.licenses.delete.useMutation({
    onSuccess: () => {
      localStorage.removeItem(`fansync:edit:${id}`);
    },
  });

  const exportData = async () => {
    const data = await utils.licenses.export.fetch({ id: id!, token: token! });
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fansync-${id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const l = q.data;

  return (
    <Page>
      <Meta title='Manage your license' noindex />
      <div className='mx-auto max-w-4xl px-5 pt-6 sm:px-8'>
        {token === null || q.error ? (
          <div className='panel mx-auto max-w-md p-8 text-center'>
            <p className='type-display text-4xl'>We need your link</p>
            <p className='mt-3 text-ash'>
              {q.error?.message ??
                "Open the manage link from your license email on this device."}
            </p>
            <Link href='/lost' className='btn-primary mt-6'>
              Email me a new link
            </Link>
          </div>
        ) : del.isSuccess ? (
          <div className='panel mx-auto max-w-md p-8 text-center'>
            <p className='type-display text-4xl'>Deleted.</p>
            <p className='mt-3 text-ash'>
              Your license, photo and signature are gone. Your number stays
              retired.
            </p>
            <Link href='/' className='btn-ghost mt-6'>
              Back to FanSync
            </Link>
          </div>
        ) : !l ? (
          <div className='grid place-items-center py-32'>
            <Loader2 className='h-8 w-8 animate-spin text-ash' />
          </div>
        ) : (
          <div className='grid gap-10 md:grid-cols-[280px_1fr]'>
            <div className='mx-auto w-[min(70vw,280px)]'>
              <LicenseCard data={{ ...fromLicense(l), name: l.name }} flat />
            </div>
            <div className='space-y-8'>
              <div>
                <p className='type-label text-volt'>Manage</p>
                <h1 className='type-display mt-1 text-5xl'>
                  Fan {formatLicenseNumber(l.number)} of {l.artist?.name}
                </h1>
                <p className='mt-2 text-ash'>
                  Signed in with your private link as {l.email}.
                </p>
                {l.hidden && (
                  <p className='mt-3 rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-sm'>
                    This license is hidden while we review a report.
                  </p>
                )}
              </div>

              <section className='panel divide-y divide-graphite'>
                {[
                  {
                    key: "matte" as const,
                    title: "Matte black card",
                    body: `Black paper with ${l.artist?.name ?? "the artist"}'s accent.`,
                    value: l.finish === "matte",
                  },
                  {
                    key: "isPublic" as const,
                    title: "Show on explore",
                    body: "Photo, handle, city, anthem and signature. Never email or name.",
                    value: l.isPublic,
                  },
                  {
                    key: "marketingOptIn" as const,
                    title: `Emails about ${l.artist?.name} & FanSync`,
                    body: "Drops, shows and new stamps.",
                    value: l.marketingOptIn,
                  },
                  ...(l.artist?.claimed
                    ? [
                        {
                          key: "artistOptIn" as const,
                          title: `Let ${l.artist.name}'s team contact me`,
                          body: "Shares your name and email with them. Turning it off stops new exports.",
                          value: l.artistOptIn,
                        },
                      ]
                    : []),
                ].map((row) => (
                  <button
                    key={row.key}
                    type='button'
                    role='switch'
                    aria-checked={row.value}
                    disabled={update.isPending}
                    onClick={() =>
                      update.mutate({
                        id: id!,
                        token: token!,
                        ...(row.key === "matte"
                          ? { finish: row.value ? "artist" : "matte" }
                          : { [row.key]: !row.value }),
                      })
                    }
                    className='flex w-full items-center gap-4 p-5 text-left'
                  >
                    <span className='flex-1'>
                      <span className='block font-semibold'>{row.title}</span>
                      <span className='block text-sm text-ash'>{row.body}</span>
                    </span>
                    <span
                      className={cn(
                        "relative h-6 w-10 shrink-0 rounded-full border",
                        row.value ? "border-volt bg-volt" : "border-graphite"
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-[18px] w-[18px] rounded-full transition-all",
                          row.value ? "left-[18px] bg-void" : "left-0.5 bg-ash"
                        )}
                      />
                    </span>
                  </button>
                ))}
              </section>

              <InnerCircle
                id={id!}
                token={token!}
                artistName={l.artist?.name ?? "the artist"}
                accent={l.artist?.theme.accent ?? "#E2F000"}
              />

              <EarlyListens
                id={id!}
                token={token!}
                artistName={l.artist?.name ?? "the artist"}
                accent={l.artist?.theme.accent ?? "#E2F000"}
              />

              <ShowPicker
                id={id!}
                token={token!}
                artistName={l.artist?.name ?? "the artist"}
              />

              {!!history.data?.length && (
                <section>
                  <p className='type-label text-ash'>
                    Your history with {l.artist?.name}
                  </p>
                  <ol className='mt-3 space-y-2'>
                    {history.data.map((e, i) => (
                      <li key={i} className='flex items-baseline gap-3'>
                        <span className='font-mono text-xs text-ash'>
                          {new Date(e.at).toLocaleDateString(undefined, {
                            dateStyle: "medium",
                          })}
                        </span>
                        <span>{e.label}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section className='flex flex-wrap gap-3'>
                <Link href={`/license/${id}`} className='btn-ghost'>
                  View public page
                </Link>
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => void exportData()}
                >
                  <Download className='h-4 w-4' /> Download my data
                </button>
              </section>

              <section className='rounded-2xl border border-signal/40 p-5'>
                <p className='font-semibold'>Delete my license</p>
                <p className='mt-1 text-sm text-ash'>
                  Removes the license, your photo and signature for good. Type
                  DELETE to confirm.
                </p>
                <div className='mt-4 flex flex-wrap gap-2'>
                  <input
                    className='field h-11 max-w-[160px]'
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder='DELETE'
                    aria-label='Type DELETE to confirm'
                  />
                  <button
                    type='button'
                    className='btn h-11 bg-signal text-void'
                    disabled={confirm !== "DELETE" || del.isPending}
                    onClick={() => del.mutate({ id: id!, token: token! })}
                  >
                    <Trash2 className='h-4 w-4' /> Delete
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
};

export default Manage;
