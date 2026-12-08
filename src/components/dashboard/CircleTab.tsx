// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { Loader2, Plus, X } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { METRIC_KEYS, METRICS, ruleLabel, type Rule } from "@/lib/circle";
import { api, type RouterOutputs } from "@/utils/trpc";

import { cn } from "@lib/utils";

// ** Local Imports
import { Empty, Spinner, Stat } from "./Shell";

type Data = RouterOutputs["circle"]["overview"];
type TierRow = Data["tiers"][number];
type PerkRow = Data["perks"][number];

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const toIso = (local: string) => (local ? new Date(local).toISOString() : null);
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

/** The issue's own example, so a first tier is one click. */
const STARTER = {
  name: "Inner Circle",
  description: "For the fans who've been there.",
  match: "any" as const,
  rules: [
    { metric: "presaves", min: 3 },
    { metric: "licenseDays", min: 365 },
  ],
};

export const CircleTab = ({ slug }: { slug: string }) => {
  const q = api.circle.overview.useQuery({ artistSlug: slug });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <Empty>{q.error?.message ?? "Couldn't load."}</Empty>;
  const d = q.data;

  return (
    <div className='space-y-12'>
      <p className='max-w-2xl text-ash'>
        Tiers for the fans who&apos;ve been there, worked out from what they do
        on FanSync: shows, release sign-ups, early listens, and how long
        they&apos;ve held a license. Members see their tier on their license and
        open perks from their private manage link. Free, and you own it.
      </p>

      <section className='grid gap-4 sm:grid-cols-3'>
        <Stat label='License holders' value={d.fans} />
        {d.tiers.slice(0, 2).map((t) => (
          <Stat
            key={t.id}
            label={t.name}
            value={t.members}
            hint={
              d.fans
                ? `${Math.round((t.members / d.fans) * 100)}% of your fans`
                : undefined
            }
          />
        ))}
      </section>

      <Tiers slug={slug} tiers={d.tiers} />
      <Perks slug={slug} data={d} />
    </div>
  );
};

const Tiers = ({ slug, tiers }: { slug: string; tiers: TierRow[] }) => {
  const utils = api.useUtils();
  const [editing, setEditing] = useState<TierRow | "new" | null>(
    tiers.length ? null : "new"
  );
  const [open, setOpen] = useState<string | null>(null);
  const remove = api.circle.removeTier.useMutation({
    onSuccess: () => utils.circle.overview.invalidate(),
  });

  return (
    <section>
      <p className='type-label text-ash'>Tiers</p>
      <ul className='mt-3 space-y-3'>
        {tiers.map((t) =>
          editing !== "new" && editing?.id === t.id ? (
            <li key={t.id}>
              <TierForm slug={slug} tier={t} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={t.id} className='panel p-4'>
              <div className='flex flex-wrap items-baseline justify-between gap-3'>
                <div>
                  <p className='font-semibold'>{t.name}</p>
                  {t.description && (
                    <p className='text-sm text-ash'>{t.description}</p>
                  )}
                </div>
                <p className='font-mono text-sm'>
                  {t.members.toLocaleString()}{" "}
                  {t.members === 1 ? "member" : "members"}
                </p>
              </div>
              <p className='mt-2 text-sm'>
                {t.rules.length
                  ? t.rules
                      .map((r, i) => {
                        const l = ruleLabel(r);
                        return i ? l.charAt(0).toLowerCase() + l.slice(1) : l;
                      })
                      .join(t.match === "all" ? " and " : " or ")
                  : "Every license holder"}
              </p>
              <div className='mt-3 flex flex-wrap gap-4 text-sm'>
                <button
                  type='button'
                  className='text-ash hover:text-bone'
                  onClick={() => setOpen(open === t.id ? null : t.id)}
                >
                  {open === t.id ? "Hide members" : "See members"}
                </button>
                <button
                  type='button'
                  className='text-ash hover:text-bone'
                  onClick={() => setEditing(t)}
                >
                  Edit
                </button>
                <button
                  type='button'
                  className='text-ash hover:text-signal'
                  onClick={() =>
                    confirm(
                      `Delete ${t.name}? Its perks stay but lose this tier.`
                    ) && remove.mutate({ artistSlug: slug, id: t.id })
                  }
                >
                  Delete
                </button>
              </div>
              {open === t.id && <Members slug={slug} tierId={t.id} />}
            </li>
          )
        )}
      </ul>
      {editing === "new" ? (
        <div className='mt-3'>
          <TierForm
            slug={slug}
            tier={tiers.length ? undefined : STARTER}
            onDone={() => setEditing(null)}
            onCancel={tiers.length ? () => setEditing(null) : undefined}
          />
        </div>
      ) : (
        <button
          type='button'
          className='btn-ghost mt-3'
          onClick={() => setEditing("new")}
        >
          <Plus className='h-4 w-4' /> New tier
        </button>
      )}
    </section>
  );
};

const TierForm = ({
  slug,
  tier,
  onDone,
  onCancel,
}: {
  slug: string;
  tier?: Pick<TierRow, "name" | "description" | "match" | "rules"> & {
    id?: string;
  };
  onDone: () => void;
  onCancel?: () => void;
}) => {
  const utils = api.useUtils();
  const [name, setName] = useState(tier?.name ?? "");
  const [description, setDescription] = useState(tier?.description ?? "");
  const [match, setMatch] = useState<"any" | "all">(tier?.match ?? "any");
  const [rules, setRules] = useState<Rule[]>(
    tier?.rules?.map((r) => ({ ...r })) ?? [{ metric: "shows", min: 2 }]
  );
  const save = api.circle.saveTier.useMutation({
    onSuccess: () => {
      void utils.circle.overview.invalidate();
      onDone();
    },
  });
  const id = tier?.id;

  return (
    <form
      className='panel space-y-4 p-4'
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({
          artistSlug: slug,
          id,
          name,
          description: description || null,
          match,
          rules,
        });
      }}
    >
      <p className='font-semibold'>{id ? `Edit ${tier?.name}` : "New tier"}</p>
      <div className='grid gap-3 sm:grid-cols-2'>
        <input
          className='field h-11'
          placeholder='Name, e.g. Inner Circle'
          aria-label='Tier name'
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className='field h-11'
          placeholder='One line for fans (optional)'
          aria-label='Description'
          value={description}
          maxLength={300}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div>
        <p className='text-sm text-ash'>Fans are in when they have</p>
        <ul className='mt-2 space-y-2'>
          {rules.map((r, i) => (
            <li key={i} className='flex flex-wrap items-center gap-2'>
              {i > 0 && (
                <span className='w-10 font-mono text-xs text-ash'>
                  {match === "all" ? "and" : "or"}
                </span>
              )}
              <input
                type='number'
                className='field h-11 w-24'
                aria-label='At least'
                min={1}
                max={10000}
                value={r.min}
                onChange={(e) =>
                  setRules(
                    rules.map((x, j) =>
                      j === i ? { ...x, min: Number(e.target.value) || 1 } : x
                    )
                  )
                }
              />
              <select
                className='field h-11 flex-1'
                aria-label='Of'
                value={r.metric}
                onChange={(e) =>
                  setRules(
                    rules.map((x, j) =>
                      j === i ? { ...x, metric: e.target.value } : x
                    )
                  )
                }
              >
                {METRIC_KEYS.map((m) => (
                  <option key={m} value={m}>
                    {METRICS[m].label}
                  </option>
                ))}
              </select>
              <button
                type='button'
                className='grid h-11 w-11 place-items-center text-ash hover:text-signal'
                aria-label='Remove rule'
                onClick={() => setRules(rules.filter((_, j) => j !== i))}
              >
                <X className='h-4 w-4' />
              </button>
            </li>
          ))}
        </ul>
        {!rules.length && (
          <p className='mt-2 text-sm'>No rules: every license holder is in.</p>
        )}
        <div className='mt-3 flex flex-wrap items-center gap-4'>
          {rules.length < 4 && (
            <button
              type='button'
              className='text-sm text-ash hover:text-bone'
              onClick={() => setRules([...rules, { metric: "shows", min: 1 }])}
            >
              + Add a rule
            </button>
          )}
          {rules.length > 1 && (
            <div className='flex gap-1 rounded-full border border-graphite p-1 text-sm'>
              {(["any", "all"] as const).map((m) => (
                <button
                  key={m}
                  type='button'
                  aria-pressed={match === m}
                  className={cn(
                    "rounded-full px-3 py-1",
                    match === m ? "bg-graphite text-bone" : "text-ash"
                  )}
                  onClick={() => setMatch(m)}
                >
                  {m === "any" ? "Any rule" : "Every rule"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {save.error && (
        <p className='text-sm text-signal'>{save.error.message}</p>
      )}
      <div className='flex gap-3'>
        <button className='btn-primary' disabled={save.isPending}>
          {save.isPending && <Loader2 className='h-4 w-4 animate-spin' />}
          {id ? "Save tier" : "Create tier"}
        </button>
        {(onCancel ?? id) && (
          <button
            type='button'
            className='btn-ghost'
            onClick={onCancel ?? onDone}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

const Members = ({ slug, tierId }: { slug: string; tierId: string }) => {
  const q = api.circle.members.useQuery({ artistSlug: slug, tierId });
  if (q.isLoading) return <Loader2 className='mt-3 h-4 w-4 animate-spin' />;
  if (!q.data?.fans.length)
    return <p className='mt-3 text-sm text-ash'>Nobody yet.</p>;
  return (
    <ul className='mt-3 divide-y divide-graphite border-t border-graphite text-sm'>
      {q.data.fans.map((f) => (
        <li key={f.licenseId} className='flex flex-wrap gap-x-3 py-2'>
          <span className='font-semibold'>@{f.username}</span>
          <span className='text-ash'>{f.name ?? f.city}</span>
          {f.email && <span className='text-ash'>{f.email}</span>}
          <span className='ml-auto font-mono text-xs text-ash'>
            {plural(f.stats.shows, "show")} ·{" "}
            {plural(f.stats.presaves, "sign-up")} ·{" "}
            {plural(f.stats.listens, "listen")} · {f.stats.licenseDays}d
          </span>
        </li>
      ))}
      {q.data.total > q.data.fans.length && (
        <li className='py-2 text-ash'>
          And {q.data.total - q.data.fans.length} more. The fan export has
          everyone.
        </li>
      )}
    </ul>
  );
};

const STATE = { upcoming: "Opens", open: "Open", ended: "Ended" } as const;

const Perks = ({ slug, data }: { slug: string; data: Data }) => {
  const utils = api.useUtils();
  const [editing, setEditing] = useState<PerkRow | "new" | null>(null);
  const remove = api.circle.removePerk.useMutation({
    onSuccess: () => utils.circle.overview.invalidate(),
  });
  const tierName = (id: string) =>
    data.tiers.find((t) => t.id === id)?.name ?? "a deleted tier";

  return (
    <section>
      <p className='type-label text-ash'>Perks</p>
      <ul className='mt-3 space-y-3'>
        {data.perks.map((p) =>
          editing !== "new" && editing?.id === p.id ? (
            <li key={p.id}>
              <PerkForm
                slug={slug}
                data={data}
                perk={p}
                onDone={() => setEditing(null)}
              />
            </li>
          ) : (
            <li key={p.id} className='panel p-4'>
              <div className='flex flex-wrap items-baseline justify-between gap-3'>
                <p className='font-semibold'>{p.title}</p>
                <p className='font-mono text-xs uppercase tracking-wider text-ash'>
                  {p.kind === "presale" ? "Presale code" : "Drop"} ·{" "}
                  {STATE[p.state]}
                  {p.state === "upcoming" ? ` ${when(p.availableAt)}` : ""}
                </p>
              </div>
              <p className='mt-1 text-sm text-ash'>
                For {p.tierIds.map(tierName).join(", ")}
                {p.endsAt ? ` · until ${when(p.endsAt)}` : ""}
              </p>
              <p className='mt-2 font-mono text-sm'>
                {p.claims} opened
                {p.uniqueCodes > 0 &&
                  ` · ${p.codesLeft} of ${p.uniqueCodes} codes left`}
                {p.code && ` · code ${p.code}`}
                {p.notifiedAt && ` · members emailed ${when(p.notifiedAt)}`}
              </p>
              <div className='mt-3 flex gap-4 text-sm'>
                <button
                  type='button'
                  className='text-ash hover:text-bone'
                  onClick={() => setEditing(p)}
                >
                  Edit
                </button>
                <button
                  type='button'
                  className='text-ash hover:text-signal'
                  onClick={() =>
                    confirm(`Delete ${p.title}? Fans lose it too.`) &&
                    remove.mutate({ artistSlug: slug, id: p.id })
                  }
                >
                  Delete
                </button>
              </div>
            </li>
          )
        )}
        {!data.perks.length && editing !== "new" && (
          <li>
            <Empty>No perks yet. A presale code is the easy first one.</Empty>
          </li>
        )}
      </ul>
      {editing === "new" ? (
        <div className='mt-3'>
          <PerkForm slug={slug} data={data} onDone={() => setEditing(null)} />
        </div>
      ) : (
        <button
          type='button'
          className='btn-ghost mt-3'
          disabled={!data.tiers.length}
          onClick={() => setEditing("new")}
        >
          <Plus className='h-4 w-4' /> New perk
        </button>
      )}
      {!data.tiers.length && (
        <p className='mt-2 text-sm text-ash'>Make a tier first.</p>
      )}
    </section>
  );
};

const PerkForm = ({
  slug,
  data,
  perk,
  onDone,
}: {
  slug: string;
  data: Data;
  perk?: PerkRow;
  onDone: () => void;
}) => {
  const utils = api.useUtils();
  const [kind, setKind] = useState<"presale" | "drop">(perk?.kind ?? "presale");
  const [title, setTitle] = useState(perk?.title ?? "");
  const [description, setDescription] = useState(perk?.description ?? "");
  const [tierIds, setTierIds] = useState<string[]>(
    perk?.tierIds ?? data.tiers.slice(0, 1).map((t) => t.id)
  );
  const [codeMode, setCodeMode] = useState<"shared" | "unique">(
    perk?.uniqueCodes ? "unique" : "shared"
  );
  const [code, setCode] = useState(perk?.code ?? "");
  const [codes, setCodes] = useState("");
  const [url, setUrl] = useState(perk?.url ?? "");
  const [availableAt, setAvailableAt] = useState(
    toLocal(perk?.availableAt ?? null)
  );
  const [endsAt, setEndsAt] = useState(toLocal(perk?.endsAt ?? null));
  const save = api.circle.savePerk.useMutation({
    onSuccess: () => {
      void utils.circle.overview.invalidate();
      onDone();
    },
  });
  const pasted = codes.split(/[\n,]/).filter((c) => c.trim()).length;

  return (
    <form
      className='panel space-y-4 p-4'
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({
          artistSlug: slug,
          id: perk?.id,
          kind,
          title,
          description: description || null,
          tierIds,
          code: kind === "presale" && codeMode === "shared" ? code : null,
          codes: kind === "presale" && codeMode === "unique" ? codes : null,
          url: kind === "drop" ? url : null,
          availableAt: toIso(availableAt),
          endsAt: toIso(endsAt),
        });
      }}
    >
      <div className='flex gap-1 rounded-full border border-graphite p-1 text-sm sm:w-fit'>
        {(["presale", "drop"] as const).map((k) => (
          <button
            key={k}
            type='button'
            aria-pressed={kind === k}
            className={cn(
              "flex-1 rounded-full px-4 py-1.5",
              kind === k ? "bg-graphite text-bone" : "text-ash"
            )}
            onClick={() => setKind(k)}
          >
            {k === "presale" ? "Presale code" : "Drop"}
          </button>
        ))}
      </div>
      <input
        className='field h-11'
        placeholder={
          kind === "presale"
            ? "Title, e.g. Lagos show presale"
            : "Title, e.g. Voice note from the studio"
        }
        aria-label='Title'
        value={title}
        maxLength={100}
        onChange={(e) => setTitle(e.target.value)}
        required
      />
      <textarea
        className='field h-20 py-3'
        placeholder={
          kind === "presale"
            ? "Where to use it, e.g. Tickets at ticketmaster.com/sgawd-lagos from 10am Friday."
            : "A line for fans (optional)"
        }
        aria-label='Description'
        value={description}
        maxLength={500}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div>
        <p className='text-sm text-ash'>For</p>
        <div className='mt-2 flex flex-wrap gap-2'>
          {data.tiers.map((t) => (
            <button
              key={t.id}
              type='button'
              aria-pressed={tierIds.includes(t.id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                tierIds.includes(t.id)
                  ? "border-volt text-bone"
                  : "border-graphite text-ash hover:text-bone"
              )}
              onClick={() =>
                setTierIds(
                  tierIds.includes(t.id)
                    ? tierIds.filter((x) => x !== t.id)
                    : [...tierIds, t.id]
                )
              }
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {kind === "presale" ? (
        <div className='space-y-3'>
          <div className='flex flex-wrap gap-4 text-sm'>
            <label className='flex items-center gap-2'>
              <input
                type='radio'
                className='accent-volt'
                checked={codeMode === "shared"}
                onChange={() => setCodeMode("shared")}
              />
              One code for everyone
            </label>
            <label className='flex items-center gap-2'>
              <input
                type='radio'
                className='accent-volt'
                checked={codeMode === "unique"}
                onChange={() => setCodeMode("unique")}
              />
              A unique code each
            </label>
          </div>
          {codeMode === "shared" ? (
            <input
              className='field h-11 font-mono'
              placeholder='SGAWDLAGOS'
              aria-label='Presale code'
              value={code}
              maxLength={64}
              onChange={(e) => setCode(e.target.value)}
              required={!perk?.uniqueCodes}
            />
          ) : (
            <>
              <textarea
                className='field h-32 py-3 font-mono text-sm'
                placeholder={
                  "One code per line, from your ticketing platform.\nA7K2-LAGOS\nB9Q4-LAGOS"
                }
                aria-label='Unique codes'
                value={codes}
                onChange={(e) => setCodes(e.target.value)}
                required={!perk?.uniqueCodes}
              />
              <p className='text-sm text-ash'>
                {pasted ? `${pasted} codes. ` : ""}
                Each member gets one the first time they open it.
                {perk?.uniqueCodes
                  ? ` ${perk.codesLeft} of ${perk.uniqueCodes} left; new codes are added to those.`
                  : ""}
              </p>
            </>
          )}
        </div>
      ) : (
        <input
          className='field h-11'
          type='url'
          placeholder='https://… (a download, a merch page, a voice note)'
          aria-label='Link'
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
      )}

      <div className='grid gap-3 sm:grid-cols-2'>
        <label className='block'>
          <span className='type-label text-ash'>Opens (optional)</span>
          <input
            type='datetime-local'
            className='field mt-1 h-11'
            value={availableAt}
            onChange={(e) => setAvailableAt(e.target.value)}
          />
        </label>
        <label className='block'>
          <span className='type-label text-ash'>Ends (optional)</span>
          <input
            type='datetime-local'
            className='field mt-1 h-11'
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </label>
      </div>
      <p className='text-sm text-ash'>
        Members who get email from you hear about it within the hour it opens.
        Everyone else sees it next time they open their manage link.
      </p>
      {save.error && (
        <p className='text-sm text-signal'>{save.error.message}</p>
      )}
      <div className='flex gap-3'>
        <button
          className='btn-primary'
          disabled={save.isPending || !tierIds.length}
        >
          {save.isPending && <Loader2 className='h-4 w-4 animate-spin' />}
          {perk ? "Save perk" : "Create perk"}
        </button>
        <button type='button' className='btn-ghost' onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
};
