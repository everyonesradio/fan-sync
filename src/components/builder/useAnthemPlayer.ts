// ** React/Next.js Imports
import { useCallback, useEffect, useRef, useState } from "react";

// ** Custom Components, Hooks, Utils, etc.
import { api } from "@/utils/trpc";

export type PlayerState = {
  playing: boolean;
  /** No audio found: the card still pulses so the moment lands. */
  mock: boolean;
  source: "spotify" | "itunes" | null;
  storeUrl?: string;
};

const MOCK_MS = 12_000;

/**
 * Plays a 30s preview for the picked anthem. When no source has one
 * (see docs/previews.md), falls back to a silent "mock" pulse.
 */
export function useAnthemPlayer({
  offline = false,
}: { offline?: boolean } = {}) {
  const utils = api.useUtils();
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [state, setState] = useState<PlayerState>({
    playing: false,
    mock: false,
    source: null,
  });

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    audio.current?.pause();
    setState((s) => ({ ...s, playing: false }));
  }, []);

  const play = useCallback(
    async (trackId: string) => {
      stop();
      let preview = null;
      if (!offline) {
        try {
          preview = await utils.artists.preview.fetch(
            { trackId },
            { staleTime: 10 * 60_000 }
          );
        } catch {
          preview = null;
        }
      }

      if (preview) {
        if (!audio.current) audio.current = new Audio();
        const el = audio.current;
        el.src = preview.url;
        el.volume = 0.8;
        el.onended = () => setState((s) => ({ ...s, playing: false }));
        try {
          await el.play();
          setState({
            playing: true,
            mock: false,
            source: preview.source,
            storeUrl: preview.storeUrl,
          });
          return;
        } catch {
          // Autoplay blocked or the file failed: fall through to the mock pulse.
        }
      }

      setState({ playing: true, mock: true, source: null });
      timer.current = setTimeout(
        () => setState((s) => ({ ...s, playing: false })),
        MOCK_MS
      );
    },
    [stop, utils, offline]
  );

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      audio.current?.pause();
    },
    []
  );

  return { ...state, play, stop };
}
