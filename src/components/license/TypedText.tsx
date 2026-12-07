// ** React/Next.js Imports
import React from "react";

// ** Third-Party Imports
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type Props = {
  value?: string;
  placeholder: string;
  active?: boolean;
  className?: string;
};

/**
 * Text that looks typed onto the card: each new character drops in with a tiny
 * ink-blur, and a caret blinks while the field is active.
 */
export const TypedText = ({ value, placeholder, active, className }: Props) => {
  const reduce = useReducedMotion();
  const chars = value ? Array.from(value) : [];

  return (
    <span className={className} aria-label={value || placeholder}>
      {chars.length === 0 ? (
        <span aria-hidden className='opacity-25'>
          {placeholder}
        </span>
      ) : (
        <span aria-hidden>
          <AnimatePresence initial={false}>
            {chars.map((c, i) => (
              <motion.span
                key={`${i}-${c}`}
                className='inline-block whitespace-pre'
                initial={
                  reduce
                    ? false
                    : { opacity: 0, y: "-0.35em", filter: "blur(3px)" }
                }
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.18, ease: [0.2, 0.9, 0.25, 1] }}
              >
                {c}
              </motion.span>
            ))}
          </AnimatePresence>
        </span>
      )}
      {active && (
        <span
          aria-hidden
          className='ml-[0.05em] inline-block h-[0.9em] w-[0.08em] translate-y-[0.1em] animate-blink bg-current'
        />
      )}
    </span>
  );
};
