// ** React/Next.js Imports
import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useState } from "react";

// ** Third-Party Imports
import { motion, useReducedMotion } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { cn } from "@lib/utils";

import { LicenseCard } from "./LicenseCard";
import { CANVAS_PAD } from "./scene-config";
import type { CardData } from "./types";

const Scene = dynamic(() => import("./FloatingLicenseScene"), { ssr: false });

/** If the scene fails (no WebGL context, texture 404), keep the DOM card. */
class SceneBoundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const hasWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
};

export const faceUrl = (id: string, face: "front" | "back") =>
  `/api/og/license/${id}?format=${face}`;

export type FloatingLicenseProps = {
  data: CardData;
  /** License id: the server renders this license's faces as textures. */
  id: string;
  url?: string;
  flipped?: boolean;
  /** Stay on the 2D DOM card (user choice, weak device). */
  flat?: boolean;
  className?: string;
};

/**
 * The issued license, floating in 3D like Algorhythm's vinyl sleeve. The DOM
 * card renders first (server HTML, accessible text, the fallback), and the
 * WebGL card fades in over it once its textures load. The builder keeps the
 * DOM card: see docs/adr/0001-css-3d-card.md.
 */
export const FloatingLicense = ({
  data,
  id,
  url,
  flipped = false,
  flat = false,
  className,
}: FloatingLicenseProps) => {
  const reduce = useReducedMotion();
  const [webgl, setWebgl] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [surface, setSurface] = useState<HTMLDivElement | null>(null);

  useEffect(() => setWebgl(hasWebGL()), []);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  const use3D = webgl && !reduce && !flat && !failed;
  const shown3D = use3D && ready;

  return (
    <div
      ref={setSurface}
      className={cn(
        "relative",
        shown3D && "cursor-grab active:cursor-grabbing",
        className
      )}
    >
      <motion.div
        animate={{ opacity: shown3D ? 0 : 1 }}
        transition={{ duration: 0.5 }}
        aria-hidden={shown3D || undefined}
        style={{ pointerEvents: shown3D ? "none" : undefined }}
      >
        <LicenseCard
          data={data}
          laminated
          flipped={flipped}
          flat={flat}
          url={url}
        />
      </motion.div>
      {use3D && surface && (
        <motion.div
          className='pointer-events-none absolute'
          style={{ inset: `-${CANVAS_PAD * 100}%` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: ready ? 1 : 0 }}
          transition={{ duration: 0.5 }}
          role='img'
          aria-label={`Fan license for @${data.username ?? ""}. Drag to turn it.`}
        >
          <SceneBoundary onError={onError}>
            <Scene
              frontUrl={faceUrl(id, "front")}
              backUrl={faceUrl(id, "back")}
              accent={data.artist.theme.accent}
              paper={data.artist.theme.paper}
              flipped={flipped}
              onReady={onReady}
              surface={surface}
            />
          </SceneBoundary>
        </motion.div>
      )}
    </div>
  );
};
