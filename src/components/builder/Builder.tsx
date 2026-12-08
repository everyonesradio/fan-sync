// ** React/Next.js Imports
import Link from "next/link";
import Script from "next/script";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

// ** Third-Party Imports
import { track } from "@vercel/analytics";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  Loader2,
  Square,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import {
  FloatingLicense,
  LicenseCard,
  SignaturePad,
  type CardData,
  type CardRegion,
} from "@/components/license";
import { ShareSheet } from "@/components/ShareSheet";
import { useFlatMode } from "@/hooks/useFlatMode";
import { withFinish, type CardTheme } from "@/lib/color";
import { DEFAULT_PRESET, presetUrl, type PhotoPresetId } from "@/lib/presets";
import { formatLicenseNumber } from "@/lib/slug";
import type { Catalog } from "@/types/catalog";
import { api } from "@/utils/trpc";

import { cn } from "@lib/utils";

import {
  AnthemPanel,
  IdentityPanel,
  IssuePanel,
  PhotoPanel,
  SignaturePanel,
} from "./Panels";
import {
  completion,
  initialState,
  nextStep,
  prevStep,
  reducer,
  regionForStep,
  STEP_LABEL,
  STEPS,
  type BuilderState,
  type Step,
} from "./state";
import { useAnthemPlayer } from "./useAnthemPlayer";

export type BuilderArtist = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  claimed: boolean;
  theme: CardTheme;
  licenseCount: number;
};

type Issued = { id: string; number: number | null; editToken: string };

type Props = {
  artist: BuilderArtist;
  /** Fixture catalog: renders the builder without the API (design review, /styleguide). */
  demoCatalog?: Catalog[];
};

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export const Builder = ({ artist, demoCatalog }: Props) => {
  const demo = !!demoCatalog;
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const set = useCallback(
    (patch: Partial<BuilderState>) => dispatch({ type: "set", patch }),
    []
  );
  const go = useCallback((step: Step) => dispatch({ type: "go", step }), []);
  const done = completion(state);
  const { flat, toggle: toggleFlat } = useFlatMode();
  const player = useAnthemPlayer({ offline: demo });

  const [phase, setPhase] = useState<"building" | "issuing" | "issued">(
    "building"
  );
  const [stamped, setStamped] = useState(false);
  const [laminated, setLaminated] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>();
  const [cropping, setCropping] = useState(false);
  const uploadRef = useRef<Promise<{
    url: string;
    path: string;
  } | null> | null>(null);

  const catalogQuery = api.artists.catalog.useQuery(
    { artistId: artist.id },
    { enabled: !demo, staleTime: 60 * 60_000, refetchOnWindowFocus: false }
  );
  const catalog = demoCatalog ?? catalogQuery.data?.items ?? [];
  const create = api.licenses.create.useMutation();

  useEffect(() => {
    track("builder_step", { step: state.step, artist: artist.slug });
  }, [state.step, artist.slug]);

  /* Photo: preview instantly, upload in the background. */
  const onFile = (file: File) => {
    if (state.photo.previewUrl && !state.photo.preset)
      URL.revokeObjectURL(state.photo.previewUrl);
    const previewUrl = URL.createObjectURL(file);
    dispatch({
      type: "photo",
      patch: {
        previewUrl,
        preset: null,
        uploaded: null,
        error: null,
        uploading: !demo,
      },
    });
    if (demo) return;

    const body = new FormData();
    body.append("file", file);
    uploadRef.current = fetch("/api/upload", { method: "POST", body })
      .then(async (res) => {
        const json = (await res.json()) as {
          url?: string;
          path?: string;
          error?: string;
        };
        if (!res.ok || !json.url || !json.path)
          throw new Error(json.error ?? "Upload failed. Try again.");
        const uploaded = { url: json.url, path: json.path };
        dispatch({ type: "photo", patch: { uploaded, uploading: false } });
        return uploaded;
      })
      .catch((e: Error) => {
        dispatch({
          type: "photo",
          patch: { error: e.message, uploading: false },
        });
        return null;
      });
  };

  const onPreset = (preset: PhotoPresetId) => {
    if (state.photo.previewUrl && !state.photo.preset)
      URL.revokeObjectURL(state.photo.previewUrl);
    uploadRef.current = null;
    dispatch({
      type: "photo",
      patch: {
        preset,
        previewUrl: presetUrl(preset),
        uploaded: null,
        uploading: false,
        error: null,
      },
    });
  };

  /** Leaving the photo step without one: the card gets the default icon. */
  const next = () => {
    if (state.step === "photo" && !state.photo.previewUrl)
      onPreset(DEFAULT_PRESET);
    go(nextStep(state.step));
  };

  const pickAnthem = (t: Catalog) => {
    set({ anthem: t });
    void player.play(t.id);
  };

  const onRegion = (region: CardRegion) => {
    if (phase === "building") go(region);
  };

  const issue = async () => {
    setError(null);
    setPhase("issuing");
    player.stop();
    try {
      let result: Issued;
      if (demo) {
        await new Promise((r) => setTimeout(r, 400));
        result = {
          id: "DEMO0000000",
          number: artist.licenseCount + 1,
          editToken: "demo",
        };
      } else {
        const uploaded = state.photo.preset
          ? null
          : (state.photo.uploaded ?? (await uploadRef.current));
        if (!state.photo.preset && state.photo.previewUrl && !uploaded)
          throw new Error(
            "Your photo didn't upload. Go back to step 1 and try again, or pick an icon."
          );
        const photo = uploaded ?? {
          preset: state.photo.preset ?? DEFAULT_PRESET,
        };
        result = await create.mutateAsync({
          artistId: artist.id,
          name: state.name,
          username: state.username,
          city: state.city,
          email: state.email,
          birthDate: state.birthDate,
          photo,
          signaturePath: state.signaturePath,
          anthem: { id: state.anthem!.id },
          acceptTerms: true,
          marketingOptIn: state.marketingOptIn,
          artistOptIn: artist.claimed && state.artistOptIn,
          isPublic: state.isPublic,
          finish: state.finish,
          bot: {
            honeypot: state.honeypot,
            startedAt: state.startedAt,
            turnstileToken,
          },
        });
        try {
          localStorage.setItem(`fansync:edit:${result.id}`, result.editToken);
        } catch {
          /* private mode */
        }
      }

      track("license_issued", { artist: artist.slug, explore: state.isPublic });
      setIssued(result);
      // The ceremony: stamp, laminate, then turn the card over.
      setStamped(true);
      setTimeout(() => setLaminated(true), 900);
      setTimeout(() => {
        setStamped(false);
        setFlipped(true);
      }, 2300);
      setTimeout(() => setPhase("issued"), 2600);
    } catch (e) {
      setPhase("building");
      setError(
        e instanceof Error ? e.message : "Something went wrong. Try again."
      );
    }
  };

  const cardData: CardData = useMemo(
    () => ({
      id: issued?.id,
      number: issued?.number ?? null,
      artist: {
        name: artist.name,
        imageUrl: artist.imageUrl,
        claimed: artist.claimed,
        theme: withFinish(artist.theme, state.finish),
      },
      photoUrl: state.photo.previewUrl,
      name: state.name,
      username: state.username.replace(/^@/, ""),
      city: state.city,
      anthem: state.anthem
        ? {
            name: state.anthem.name,
            albumName: state.anthem.album_name,
            imageUrl: state.anthem.images[0]?.url ?? null,
            releaseDate: state.anthem.release_date,
            albumType: state.anthem.album_type,
          }
        : null,
      signaturePath: state.signaturePath || null,
      issuedAt: null,
    }),
    [
      issued,
      artist,
      state.photo.previewUrl,
      state.name,
      state.username,
      state.city,
      state.anthem,
      state.signaturePath,
      state.finish,
    ]
  );

  const building = phase === "building";
  const signing = building && state.step === "signature";
  const url =
    issued && typeof window !== "undefined"
      ? `${window.location.origin}/license/${issued.id}`
      : undefined;

  return (
    <div className='mx-auto grid max-w-6xl gap-6 px-5 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-12'>
      {/* Card column */}
      <div className='lg:sticky lg:top-6 lg:self-start'>
        <motion.div
          initial={{ opacity: 0, y: 40, rotate: -4, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 16 }}
          className='mx-auto w-[min(62vw,280px)] sm:w-[340px] lg:w-[380px]'
        >
          {phase === "issued" && issued && !demo ? (
            // Issued: the card becomes an object you can pick up and turn.
            <FloatingLicense
              data={cardData}
              id={issued.id}
              url={url}
              flipped={flipped}
              flat={flat}
            />
          ) : (
            <LicenseCard
              data={cardData}
              active={building ? regionForStep(state.step) : null}
              onRegion={building ? onRegion : undefined}
              playing={player.playing}
              flat={flat}
              still={signing}
              stamped={stamped}
              laminated={laminated}
              flipped={flipped}
              url={url}
              signatureSlot={
                signing ? (
                  <SignaturePad
                    key={state.signaturePath ? "has" : "empty"}
                    value={state.signaturePath || null}
                    onChange={(signaturePath) => set({ signaturePath })}
                  />
                ) : undefined
              }
            />
          )}
        </motion.div>

        {phase !== "issued" && (
          <nav
            aria-label='License steps'
            className='mx-auto mt-6 flex max-w-[440px] items-center justify-center gap-1.5'
          >
            {STEPS.map((s, i) => (
              <button
                key={s}
                type='button'
                disabled={!building}
                onClick={() => go(s)}
                aria-current={state.step === s ? "step" : undefined}
                className={cn(
                  "type-label flex h-10 items-center gap-1.5 rounded-full border px-3 transition-colors sm:px-3.5",
                  state.step === s
                    ? "border-volt bg-volt text-void"
                    : "border-graphite text-ash hover:text-bone",
                  done[s] && state.step !== s && "border-volt/40 text-bone"
                )}
              >
                {done[s] ? (
                  <Check className='h-3 w-3' />
                ) : (
                  <span className='tabular-nums'>{i + 1}</span>
                )}
                <span className={cn(state.step !== s && "hidden sm:inline")}>
                  {STEP_LABEL[s]}
                </span>
              </button>
            ))}
          </nav>
        )}
        <div className='mt-3 flex justify-center'>
          <button
            type='button'
            onClick={toggleFlat}
            className='type-label inline-flex h-10 items-center gap-1.5 px-2 text-ash hover:text-bone'
          >
            {flat ? (
              <Box className='h-3 w-3' />
            ) : (
              <Square className='h-3 w-3' />
            )}
            {flat ? "Switch to 3D" : "Switch to 2D"}
          </button>
        </div>
      </div>

      {/* Panel column */}
      <div className='relative min-w-0'>
        <AnimatePresence mode='wait'>
          {phase === "issued" && issued ? (
            <motion.div
              key='issued'
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className='lg:pt-10'
            >
              <p className='type-label text-volt'>Issued</p>
              <h2 className='type-display mt-1 text-5xl sm:text-6xl'>
                Fan {formatLicenseNumber(issued.number)} of {artist.name}
              </h2>
              <p className='mt-3 text-ash'>
                {demo
                  ? "Demo mode: nothing was saved."
                  : `We emailed it to ${state.email}, with a private link to manage it.`}
              </p>
              {!demo && (
                <ShareSheet
                  id={issued.id}
                  artistName={artist.name}
                  number={issued.number}
                  className='mt-6'
                />
              )}
              <div className='mt-6 flex flex-wrap gap-3 text-sm'>
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => setFlipped((f) => !f)}
                >
                  Flip card
                </button>
                {!demo && (
                  <Link className='btn-ghost' href={`/license/${issued.id}`}>
                    Open license page
                  </Link>
                )}
                <Link className='btn-ghost' href={`/a/${artist.slug}`}>
                  See {artist.name} fans
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={state.step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: [0.2, 0.9, 0.25, 1] }}
              className='lg:pt-10'
            >
              {state.step === "photo" && (
                <PhotoPanel
                  photo={state.photo}
                  onFile={onFile}
                  onPreset={onPreset}
                  onCropping={setCropping}
                />
              )}
              {state.step === "identity" && (
                <IdentityPanel state={state} set={set} />
              )}
              {state.step === "anthem" && (
                <AnthemPanel
                  catalog={catalog}
                  loading={!demo && catalogQuery.isLoading}
                  selected={state.anthem}
                  player={player}
                  onPick={pickAnthem}
                  onToggle={() =>
                    player.playing
                      ? player.stop()
                      : state.anthem && void player.play(state.anthem.id)
                  }
                />
              )}
              {state.step === "signature" && (
                <SignaturePanel
                  signed={!!state.signaturePath}
                  onClear={() => set({ signaturePath: "" })}
                  finish={state.finish}
                  onFinish={(finish) => set({ finish })}
                  theme={artist.theme}
                />
              )}
              {state.step === "issue" && (
                <IssuePanel
                  state={state}
                  set={set}
                  artistName={artist.name}
                  artistClaimed={artist.claimed}
                  turnstile={
                    SITE_KEY && !demo ? (
                      <Turnstile
                        siteKey={SITE_KEY}
                        onToken={setTurnstileToken}
                      />
                    ) : null
                  }
                />
              )}

              {error && (
                <p
                  role='alert'
                  className='mt-4 rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-sm'
                >
                  {error}{" "}
                  {error.includes("already have") && (
                    <Link
                      href={`/lost?artist=${artist.slug}`}
                      className='underline'
                    >
                      Email me the link
                    </Link>
                  )}
                </p>
              )}

              <div
                className={cn(
                  "mt-8 flex items-center justify-between gap-3",
                  cropping && state.step === "photo" && "hidden"
                )}
              >
                <button
                  type='button'
                  className='btn-ghost'
                  onClick={() => go(prevStep(state.step))}
                  disabled={state.step === "photo" || !building}
                >
                  <ArrowLeft className='h-4 w-4' /> Back
                </button>
                {state.step === "issue" ? (
                  <button
                    type='button'
                    className='btn-primary h-14 px-8 text-base'
                    disabled={!done.issue || !building}
                    onClick={() => void issue()}
                  >
                    {phase === "issuing" ? (
                      <Loader2 className='h-4 w-4 animate-spin' />
                    ) : null}
                    Issue my license
                  </button>
                ) : (
                  <button
                    type='button'
                    className='btn-primary'
                    disabled={state.step !== "photo" && !done[state.step]}
                    onClick={next}
                  >
                    {state.step === "signature"
                      ? "Looks good"
                      : state.step === "photo" && !state.photo.previewUrl
                        ? "Skip, use an icon"
                        : "Next"}{" "}
                    <ArrowRight className='h-4 w-4' />
                  </button>
                )}
              </div>
              {state.step === "issue" && !done.issue && (
                <p className='mt-3 text-right text-sm text-ash'>
                  {(["identity", "anthem", "signature"] as const)
                    .filter((s) => !done[s])
                    .map((s) => `${STEP_LABEL[s]} isn't done`)
                    .join(" · ")}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

/** Cloudflare Turnstile, only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. */
const Turnstile = ({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (t: string) => void;
}) => {
  useEffect(() => {
    (window as unknown as Record<string, unknown>).fansyncTurnstile = onToken;
  }, [onToken]);
  return (
    <>
      <Script
        src='https://challenges.cloudflare.com/turnstile/v0/api.js'
        async
        defer
      />
      <div
        className='cf-turnstile'
        data-sitekey={siteKey}
        data-theme='dark'
        data-callback='fansyncTurnstile'
      />
    </>
  );
};
