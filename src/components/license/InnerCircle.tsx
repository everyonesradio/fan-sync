// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { Check, Copy, ExternalLink, Loader2, Lock } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { api, type RouterOutputs } from "@/utils/trpc";

import { cn } from "@lib/utils";

const day = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** Tier names on the public license. Nothing about perks. */
export const TierBadges = ({
  licenseId,
  accent,
  className,
}: {
  licenseId: string;
  accent: string;
  className?: string;
}) => {
  const q = api.circle.badges.useQuery({ id: licenseId });
  if (!q.data?.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {q.data.map((name) => (
        <li
          key={name}
          className='type-label rounded-full border px-3 py-1'
          style={{ borderColor: accent, color: accent }}
        >
          {name}
        </li>
      ))}
    </ul>
  );
};

/**
 * The fan's membership, behind their manage link: which tiers they're in,
 * how close they are to the rest, and the perks they can open.
 */
export const InnerCircle = ({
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
  const q = api.circle.mine.useQuery({ id, token }, { retry: false });
  if (!q.data?.tiers.length) return null;
  const { tiers, perks } = q.data;
  const inAny = tiers.some((t) => t.member);

  return (
    <section className='space-y-5'>
      <div>
        <p className='type-label' style={{ color: accent }}>
          {artistName} · Inner Circle
        </p>
        <p className='type-display mt-1 text-3xl'>
          {inAny
            ? `You're in ${tiers
                .filter((t) => t.member)
                .map((t) => t.name)
                .join(" & ")}`
            : "Not in yet"}
        </p>
        <p className='mt-1 text-sm text-ash'>
          Worked out from what you do here: shows you add, releases you sign up
          for, early listens and how long you&apos;ve had your license.
        </p>
      </div>

      <ul className='space-y-3'>
        {tiers.map((t) => (
          <li key={t.id} className='panel p-4'>
            <div className='flex items-baseline justify-between gap-3'>
              <p className='font-semibold'>{t.name}</p>
              {t.member ? (
                <span
                  className='type-label flex items-center gap-1'
                  style={{ color: accent }}
                >
                  <Check className='h-3.5 w-3.5' /> Member
                </span>
              ) : (
                <span className='type-label text-ash'>
                  {t.match === "all" || t.progress.length < 2
                    ? "To join"
                    : "Any one of these"}
                </span>
              )}
            </div>
            {t.description && (
              <p className='mt-1 text-sm text-ash'>{t.description}</p>
            )}
            {!t.member && (
              <ul className='mt-3 space-y-2'>
                {t.progress.map((r) => (
                  <li key={r.metric} className='text-sm'>
                    <div className='flex justify-between gap-3'>
                      <span>{r.label}</span>
                      <span className='font-mono text-xs text-ash'>
                        {r.have}/{r.min}
                      </span>
                    </div>
                    <div className='mt-1 h-1.5 rounded-full bg-graphite'>
                      <div
                        className='h-full rounded-full'
                        style={{
                          width: `${Math.round((r.have / r.min) * 100)}%`,
                          background: accent,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {perks.length > 0 && (
        <div>
          <p className='type-label text-ash'>Perks</p>
          <ul className='mt-3 space-y-3'>
            {perks.map((p) => (
              <Perk key={p.id} id={id} token={token} perk={p} accent={accent} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

type PerkData = RouterOutputs["circle"]["mine"]["perks"][number];

const Perk = ({
  id,
  token,
  perk,
  accent,
}: {
  id: string;
  token: string;
  perk: PerkData;
  accent: string;
}) => {
  const utils = api.useUtils();
  const [copied, setCopied] = useState(false);
  const claim = api.circle.claim.useMutation({
    onSuccess: () => void utils.circle.mine.invalidate(),
  });
  const code = perk.code ?? claim.data?.code ?? null;
  const url = perk.url ?? claim.data?.url ?? null;
  const open = perk.claimed || claim.isSuccess;
  const locked = !perk.unlocked || perk.state !== "open";

  return (
    <li className={cn("panel p-4", locked && "opacity-70")}>
      <div className='flex items-baseline justify-between gap-3'>
        <p className='font-semibold'>{perk.title}</p>
        <p className='type-label shrink-0 text-ash'>
          {perk.kind === "presale" ? "Presale" : "Drop"}
        </p>
      </div>
      {perk.description && (
        <p className='mt-1 text-sm text-ash'>{perk.description}</p>
      )}

      {!perk.unlocked ? (
        <p className='mt-3 flex items-center gap-2 text-sm text-ash'>
          <Lock className='h-3.5 w-3.5' /> For {perk.tierNames.join(" or ")}
        </p>
      ) : perk.state === "upcoming" && perk.availableAt ? (
        <p className='mt-3 flex items-center gap-2 text-sm text-ash'>
          <Lock className='h-3.5 w-3.5' /> Opens {day(perk.availableAt)}
        </p>
      ) : open ? (
        <div className='mt-3 flex flex-wrap items-center gap-3'>
          {code && (
            <>
              <code
                className='rounded-lg border px-3 py-2 font-mono text-lg tracking-wider'
                style={{ borderColor: accent }}
              >
                {code}
              </code>
              <button
                type='button'
                className='btn-ghost'
                onClick={() => {
                  void navigator.clipboard?.writeText(code);
                  setCopied(true);
                }}
              >
                {copied ? (
                  <Check className='h-4 w-4' />
                ) : (
                  <Copy className='h-4 w-4' />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            </>
          )}
          {url && (
            <a
              href={url}
              target='_blank'
              rel='noreferrer'
              className='btn-ghost'
            >
              Open <ExternalLink className='h-4 w-4' />
            </a>
          )}
        </div>
      ) : (
        <button
          type='button'
          className='mt-3 inline-flex h-11 items-center gap-2 rounded-full px-5 font-semibold text-void'
          style={{ background: accent }}
          disabled={claim.isPending}
          onClick={() => claim.mutate({ id, token, perkId: perk.id })}
        >
          {claim.isPending && <Loader2 className='h-4 w-4 animate-spin' />}
          {perk.kind === "presale" ? "Show my code" : "Open it"}
        </button>
      )}
      {perk.unlocked && perk.endsAt && perk.state === "open" && (
        <p className='mt-2 font-mono text-xs text-ash'>
          Until {day(perk.endsAt)}
        </p>
      )}
      {claim.error && (
        <p className='mt-2 text-sm text-signal'>{claim.error.message}</p>
      )}
    </li>
  );
};
