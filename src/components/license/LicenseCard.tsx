// ** React/Next.js Imports
import React, { useEffect, useRef, useState } from "react";

// ** Third-Party Imports
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { cn } from "@lib/utils";

import { CardBack, CardFront } from "./CardFaces";
import { cardVars } from "./theme";
import type { CardData, CardRegion } from "./types";

export type LicenseCardProps = {
  data: CardData;
  /** Back of the card (QR side). */
  flipped?: boolean;
  /** Adds the holographic laminate. Off while building, on once issued. */
  laminated?: boolean;
  /** Shows the ISSUED stamp. */
  stamped?: boolean;
  playing?: boolean;
  /** No 3D: for reduced motion, weak devices, or a user's choice. */
  flat?: boolean;
  active?: CardRegion | null;
  onRegion?: (region: CardRegion) => void;
  signatureSlot?: React.ReactNode;
  /** Pause pointer tilt (e.g. while signing). */
  still?: boolean;
  url?: string;
  className?: string;
};

const SPRING = { stiffness: 180, damping: 18, mass: 0.6 };

/**
 * The fan license. A DOM card in CSS 3D: crisp text, real inputs and a signature
 * pad can live on it, and it degrades to a flat card with no work.
 * See docs/adr/0001-css-3d-card.md.
 */
export const LicenseCard = ({
  data,
  flipped = false,
  laminated = false,
  stamped = false,
  playing = false,
  flat: flatProp = false,
  active,
  onRegion,
  signatureSlot,
  still = false,
  url = "https://fansync.app",
  className,
}: LicenseCardProps) => {
  const reduce = useReducedMotion();
  const flat = flatProp || !!reduce;
  const ref = useRef<HTMLDivElement>(null);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, SPRING);
  const sy = useSpring(py, SPRING);
  const rotateX = useTransform(sy, [0, 1], [10, -10]);
  const rotateY = useTransform(sx, [0, 1], [-14, 14]);
  const mx = useTransform(sx, (v) => `${v * 100}%`);
  const my = useTransform(sy, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(farthest-corner circle at ${mx} ${my}, rgba(255,255,255,0.35), transparent 45%)`;

  const onPointerMove = (e: React.PointerEvent) => {
    if (flat || still || e.pointerType === "touch") return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };

  const reset = () => {
    px.set(0.5);
    py.set(0.5);
  };

  useEffect(() => {
    if (still) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // Gentle idle sway on touch devices, where there's no hover to tilt with.
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    setTouch(window.matchMedia?.("(hover: none)").matches ?? false);
  }, []);
  useEffect(() => {
    if (flat || still || !touch) return;
    let frame = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const s = (t - start) / 1000;
      px.set(0.5 + Math.sin(s * 0.7) * 0.18);
      py.set(0.5 + Math.cos(s * 0.5) * 0.12);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [flat, still, touch, px, py]);

  const light = (side: "front" | "back") => (
    <>
      {!flat && (
        <motion.div
          aria-hidden
          className='pointer-events-none absolute inset-0 rounded-card mix-blend-overlay'
          style={{ backgroundImage: glare }}
        />
      )}
      <AnimatePresence>
        {laminated && (
          <motion.div
            aria-hidden
            className='holo pointer-events-none absolute inset-0 rounded-card'
            style={
              flat
                ? undefined
                : ({ "--mx": mx, "--my": my } as unknown as React.CSSProperties)
            }
            initial={{ opacity: 0 }}
            animate={{ opacity: flat ? 0.14 : side === "front" ? 0.3 : 0.16 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          />
        )}
      </AnimatePresence>
    </>
  );

  const faces = (
    <>
      <div
        className={cn(
          "absolute inset-0 [backface-visibility:hidden]",
          flat && flipped && "invisible"
        )}
      >
        <CardFront
          data={data}
          active={active}
          onRegion={onRegion}
          playing={playing}
          signatureSlot={signatureSlot}
        />
        {light("front")}
      </div>
      <div
        className={cn(
          "absolute inset-0 [backface-visibility:hidden]",
          !flat && "[transform:rotateY(180deg)]",
          flat && !flipped && "invisible"
        )}
      >
        <CardBack data={data} url={url} />
        {light("back")}
      </div>
    </>
  );

  return (
    <div
      ref={ref}
      className={cn(
        "relative aspect-[5/8] w-full select-none [container-type:inline-size] [perspective:1400px]",
        className
      )}
      style={cardVars(data.artist.theme)}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
    >
      <motion.div
        className='relative h-full w-full rounded-card shadow-lift [transform-style:preserve-3d]'
        style={flat ? undefined : { rotateX, rotateY }}
        animate={playing && !flat ? { scale: [1, 1.012, 1] } : { scale: 1 }}
        transition={
          playing
            ? { duration: 0.5, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.3 }
        }
      >
        <motion.div
          className='relative h-full w-full [transform-style:preserve-3d]'
          animate={{ rotateY: flat ? 0 : flipped ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 70, damping: 14 }}
        >
          {faces}
        </motion.div>

        {playing && (
          <motion.div
            aria-hidden
            className='pointer-events-none absolute -inset-[6%] -z-10 rounded-[40px] bg-card-glow blur-3xl'
            animate={{ opacity: [0.15, 0.45, 0.15] }}
            transition={{ duration: 0.5, repeat: Infinity }}
          />
        )}

        <AnimatePresence>
          {stamped && !flipped && <IssuedStamp key='stamp' flat={flat} />}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

/** Rubber stamp that slams onto the card when the license is issued. */
const IssuedStamp = ({ flat }: { flat: boolean }) => {
  const date = new Date()
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
  return (
    <motion.div
      aria-hidden
      className='pointer-events-none absolute right-[6%] top-[38%] [container-type:inline-size] w-[44%]'
      initial={flat ? { opacity: 0 } : { opacity: 0, scale: 2.6, rotate: -4 }}
      animate={{ opacity: 0.88, scale: 1, rotate: -14 }}
      exit={{ opacity: 0 }}
      transition={
        flat
          ? { duration: 0.2 }
          : { type: "spring", stiffness: 520, damping: 16, mass: 0.9 }
      }
    >
      <div className='rounded-[4cqw] border-[2.4cqw] border-signal px-[5cqw] py-[3cqw] text-center text-signal mix-blend-multiply [filter:url(#ink)]'>
        <p className='type-display text-[22cqw] leading-none'>Issued</p>
        <p className='font-mono text-[7cqw] font-medium tracking-widest'>
          {date}
        </p>
      </div>
      <svg className='absolute h-0 w-0'>
        <filter id='ink'>
          <feTurbulence
            type='fractalNoise'
            baseFrequency='0.9'
            numOctaves='2'
            result='noise'
          />
          <feDisplacementMap in='SourceGraphic' in2='noise' scale='3' />
        </filter>
      </svg>
    </motion.div>
  );
};
