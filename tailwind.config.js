// Token colors are CSS variables (artist themes swap them at runtime).
// color-mix keeps Tailwind's opacity modifiers working, e.g. bg-card-ink/10.
const mix = (v) =>
  `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        void: mix("--fs-void"),
        carbon: mix("--fs-carbon"),
        graphite: mix("--fs-graphite"),
        ash: mix("--fs-ash"),
        bone: mix("--fs-bone"),
        volt: mix("--fs-volt"),
        signal: mix("--fs-signal"),
        card: {
          accent: mix("--card-accent"),
          ink: mix("--card-ink"),
          paper: mix("--card-paper"),
          glow: mix("--card-glow"),
          band: mix("--card-band"),
          "on-accent": mix("--card-on-accent"),
        },
      },
      fontFamily: {
        display: ["var(--font-archivo)", "Archivo", "system-ui", "sans-serif"],
        sans: ["var(--font-archivo)", "Archivo", "system-ui", "sans-serif"],
        mono: [
          "var(--font-plex-mono)",
          "IBM Plex Mono",
          "ui-monospace",
          "monospace",
        ],
      },
      borderRadius: {
        card: "var(--radius-card)",
      },
      boxShadow: {
        card: "0 1px 0 rgba(255,255,255,0.08) inset, 0 30px 60px -20px rgba(0,0,0,0.6), 0 12px 24px -12px rgba(0,0,0,0.5)",
        lift: "0 40px 80px -24px rgba(0,0,0,0.7)",
      },
      transitionTimingFunction: {
        settle: "cubic-bezier(0.2, 0.9, 0.25, 1)",
      },
      keyframes: {
        blink: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0" } },
        eq: {
          "0%,100%": { transform: "scaleY(0.25)" },
          "50%": { transform: "scaleY(1)" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      animation: {
        blink: "blink 1s steps(1) infinite",
        eq: "eq 0.9s ease-in-out infinite",
        marquee: "marquee 40s linear infinite",
      },
    },
  },
  plugins: [],
};
