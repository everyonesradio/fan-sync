// ** React/Next.js Imports
import React, { useEffect, useRef, useState } from "react";

// ** Third-Party Imports
import { ExternalLink, Loader2, Pause, Play } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { cn } from "@lib/utils";

type Track = {
  id: string;
  title: string;
  kind: "link" | "upload";
  provider: string | null;
  durationSec: number | null;
};
type Started = {
  playId: string;
  kind: "link" | "upload";
  url: string;
  embedUrl: string | null;
};

const clock = (s: number | null) => {
  if (s == null || !isFinite(s)) return "–:––";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

/**
 * Plays a private listen. Each press asks the server first (which spends a
 * play on limited links). A shared link then plays in the service's own
 * player, or opens in a new tab; an upload streams from a short-lived URL
 * and reports how far the listener got. No download control.
 */
export const PrivatePlayer = ({
  tracks,
  accent,
  start,
  report,
}: {
  tracks: Track[];
  accent: string;
  start: (trackId: string) => Promise<Started>;
  report: (playId: string, sec: number, duration: number | null) => void;
}) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [current, setCurrent] = useState<{
    trackId: string;
    playId: string;
  } | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Links the listener has unlocked this visit, so a second look is free. */
  const [opened, setOpened] = useState<Record<string, Started>>({});
  const lastReport = useRef(0);

  const flush = () => {
    const a = audio.current;
    if (!a || !current) return;
    report(
      current.playId,
      a.currentTime,
      isFinite(a.duration) ? a.duration : null
    );
    lastReport.current = Date.now();
  };

  // Report when the tab is hidden or closed, too.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  });

  const openLink = async (t: Track) => {
    if (opened[t.id]) return;
    audio.current?.pause();
    setError(null);
    setLoading(t.id);
    try {
      const r = await start(t.id);
      setOpened((o) => ({ ...o, [t.id]: r }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(null);
    }
  };

  const toggle = async (t: Track) => {
    if (t.kind === "link") return openLink(t);
    const a = audio.current;
    if (!a) return;
    if (current?.trackId === t.id) {
      if (a.paused) void a.play();
      else a.pause();
      return;
    }
    flush();
    setError(null);
    setLoading(t.id);
    try {
      const { playId, url } = await start(t.id);
      setCurrent({ trackId: t.id, playId });
      setTime(0);
      setDuration(t.durationSec);
      a.src = url;
      await a.play();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div>
      <audio
        ref={audio}
        preload='none'
        controlsList='nodownload'
        className='hidden'
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          flush();
        }}
        onEnded={() => {
          setPlaying(false);
          flush();
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (isFinite(d)) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime);
          if (Date.now() - lastReport.current > 10_000) flush();
        }}
      >
        <track kind='captions' />
      </audio>
      <ol className='panel divide-y divide-graphite'>
        {tracks.map((t, i) => {
          const active = current?.trackId === t.id;
          const total = active ? duration : t.durationSec;
          const link = opened[t.id];
          return (
            <li key={t.id} className='p-3'>
              <div className='flex items-center gap-3'>
                <button
                  type='button'
                  className='grid h-11 w-11 shrink-0 place-items-center rounded-full text-void'
                  style={{ background: accent }}
                  aria-label={
                    active && playing ? `Pause ${t.title}` : `Play ${t.title}`
                  }
                  onClick={() => void toggle(t)}
                  disabled={!!loading || !!link}
                >
                  {loading === t.id ? (
                    <Loader2 className='h-5 w-5 animate-spin' />
                  ) : active && playing ? (
                    <Pause className='h-5 w-5' />
                  ) : (
                    <Play className='ml-0.5 h-5 w-5' />
                  )}
                </button>
                <span className='w-5 font-mono text-xs text-ash'>{i + 1}</span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate font-semibold",
                    active && "text-bone"
                  )}
                >
                  {t.title}
                </span>
                <span className='font-mono text-xs text-ash'>
                  {t.kind === "link"
                    ? t.provider
                    : `${active ? `${clock(time)} / ` : ""}${clock(total)}`}
                </span>
              </div>
              {link?.embedUrl && (
                <iframe
                  src={link.embedUrl}
                  title={t.title}
                  className='mt-3 w-full rounded-lg border-0'
                  height={link.embedUrl.includes("youtube") ? 220 : 152}
                  allow='autoplay; encrypted-media; fullscreen'
                  // Origin only: the listen key in our URL stays with us.
                  referrerPolicy='strict-origin'
                  loading='lazy'
                />
              )}
              {link && (
                <a
                  href={link.url}
                  target='_blank'
                  rel='noreferrer'
                  className={cn(
                    "mt-3 inline-flex items-center gap-1.5 text-sm",
                    link.embedUrl ? "text-ash hover:text-bone" : "btn-ghost"
                  )}
                >
                  {link.embedUrl
                    ? `Open in ${t.provider}`
                    : `Listen on ${t.provider}`}
                  <ExternalLink className='h-3.5 w-3.5' />
                </a>
              )}
              {active && (
                <input
                  type='range'
                  aria-label='Seek'
                  className='mt-3 w-full'
                  style={{ accentColor: accent }}
                  min={0}
                  max={duration ?? 0}
                  step={1}
                  value={time}
                  onChange={(e) => {
                    if (audio.current)
                      audio.current.currentTime = Number(e.target.value);
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      {error && <p className='mt-3 text-sm text-signal'>{error}</p>}
    </div>
  );
};
