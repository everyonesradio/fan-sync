// ** React/Next.js Imports
import React, { useCallback, useEffect, useRef, useState } from "react";

// ** Third-Party Imports
import { Pause, Play, Shuffle } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { LicenseCard } from "@/components/license";
import type { CardData } from "@/components/license/types";

import { cn } from "@lib/utils";

/** Where each card sits in the deck: 0 is the front. */
const SLOTS = [
  { x: 0, y: 0, z: 0, r: 0, s: 1 },
  { x: 30, y: -3, z: -90, r: 8, s: 0.94 },
  { x: -30, y: -1, z: -150, r: -8, s: 0.92 },
  { x: 2, y: -9, z: -230, r: 3, s: 0.86 },
];
const EVERY_MS = 3800;
const TILT = { stiffness: 120, damping: 18, mass: 0.7 };

export type DeckCard = { data: CardData; caption: string };

/**
 * The landing hero's stack of licenses. The whole deck turns toward the
 * pointer, every card drifts on its own beat, and the front card is dealt to
 * the back every few seconds so each artist's colors get a turn. Tap a card to
 * bring it forward. Reduced motion: a still stack that changes on tap only.
 */
export const LicenseDeck = ({
  cards,
  className,
}: {
  cards: DeckCard[];
  className?: string;
}) => {
  const reduce = useReducedMotion() ?? false;
  const [order, setOrder] = useState(() => cards.map((_, i) => i));
  const [dealt, setDealt] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, TILT);
  const sy = useSpring(my, TILT);
  const rotateY = useTransform(sx, (v) => v * 16);
  const rotateX = useTransform(sy, (v) => v * -11);

  const front = order[0];

  const deal = useCallback(() => {
    setDealt(order[0]);
    setOrder([...order.slice(1), order[0]]);
  }, [order]);

  const bringForward = (card: number) => {
    if (card === front) return deal();
    setDealt(null);
    setOrder((o) => [card, ...o.filter((c) => c !== card)]);
  };

  // Deal on a timer, but never while someone is looking closely, when they
  // paused it, in a background tab, or with reduced motion.
  useEffect(() => {
    if (reduce || paused || hovering) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") deal();
    }, EVERY_MS);
    return () => window.clearInterval(t);
  }, [reduce, paused, hovering, deal]);

  // The deck follows the pointer anywhere on the page, not just over a card.
  useEffect(() => {
    if (reduce) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = stage.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      mx.set(
        Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth / 2)))
      );
      my.set(
        Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight / 2)))
      );
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduce, mx, my]);

  const glow = cards[front].data.artist.theme.glow;

  return (
    <div className={cn("relative", className)}>
      {/* The front card's artist color, behind the deck. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={front}
          aria-hidden
          className='pointer-events-none absolute inset-[-10%] rounded-full blur-3xl'
          style={{
            background: `radial-gradient(closest-side, color-mix(in srgb, ${glow} 38%, transparent), transparent)`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1 }}
        />
      </AnimatePresence>

      <div
        ref={stage}
        className='relative mx-auto aspect-[1/1] w-full sm:aspect-[5/6] [perspective:1400px]'
        onPointerEnter={(e) => e.pointerType !== "touch" && setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        aria-hidden
      >
        <motion.div
          className='absolute inset-0 [transform-style:preserve-3d]'
          style={reduce ? undefined : { rotateX, rotateY }}
        >
          {cards.map((card, i) => {
            const slot = order.indexOf(i);
            const at = SLOTS[Math.min(slot, SLOTS.length - 1)];
            const leaving = dealt === i && slot === order.length - 1;
            return (
              <motion.button
                key={i}
                type='button'
                tabIndex={-1}
                onClick={() => bringForward(i)}
                className='absolute left-1/2 top-1/2 w-[58%] [transform-style:preserve-3d]'
                style={{ zIndex: 10 - slot }}
                initial={false}
                animate={
                  reduce
                    ? {
                        x: `calc(-50% + ${at.x}%)`,
                        y: `calc(-50% + ${at.y}%)`,
                        rotateZ: at.r,
                        scale: at.s,
                        opacity: slot === 0 ? 1 : 0.85,
                      }
                    : {
                        // The dealt card swings out to the right, then tucks in
                        // at the back.
                        x: leaving
                          ? [
                              "-50%",
                              "calc(-50% + 95%)",
                              `calc(-50% + ${at.x}%)`,
                            ]
                          : `calc(-50% + ${at.x}%)`,
                        y: `calc(-50% + ${at.y}%)`,
                        z: leaving ? [0, 60, at.z] : at.z,
                        rotateZ: leaving ? [0, 16, at.r] : at.r,
                        scale: at.s,
                        opacity: 1,
                      }
                }
                transition={
                  leaving
                    ? { duration: 0.9, times: [0, 0.45, 1], ease: "easeInOut" }
                    : { type: "spring", stiffness: 140, damping: 18 }
                }
              >
                {/* Each card drifts on its own beat. */}
                <motion.div
                  animate={reduce ? undefined : { y: [0, -8, 0] }}
                  transition={{
                    duration: 5 + i * 0.7,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: i * 0.4,
                  }}
                >
                  <LicenseCard
                    data={card.data}
                    laminated={slot === 0}
                    still
                    flat={reduce}
                  />
                </motion.div>
              </motion.button>
            );
          })}
        </motion.div>
      </div>

      <div className='relative mt-4 flex items-center justify-center gap-3'>
        <p className='type-label min-w-0 truncate text-ash'>
          {cards[front].caption}
        </p>
        <button
          type='button'
          className='btn-ghost h-9 w-9 shrink-0 justify-center p-0'
          onClick={deal}
          aria-label='Next card'
        >
          <Shuffle className='h-4 w-4' />
        </button>
        {!reduce && (
          <button
            type='button'
            className='btn-ghost h-9 w-9 shrink-0 justify-center p-0'
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play the cards" : "Pause the cards"}
            aria-pressed={paused}
          >
            {paused ? (
              <Play className='h-4 w-4' />
            ) : (
              <Pause className='h-4 w-4' />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
