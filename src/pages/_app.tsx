// ** React/Next.js Imports
import type { AppProps } from "next/app";
import React from "react";

// ** Third-Party Imports
import { Analytics } from "@vercel/analytics/react";
import { MotionConfig } from "motion/react";

// ** Custom Components, Hooks, Utils, etc.
import { archivo, plexMono } from "@/styles/fonts";
import { api } from "@/utils/trpc";

// ** Styles
import "@/styles/globals.css";

function App({ Component, pageProps }: AppProps) {
  return (
    <MotionConfig reducedMotion='user'>
      <div
        className={`${archivo.variable} ${plexMono.variable} min-h-dvh font-sans`}
      >
        <Component {...pageProps} />
      </div>
      <Analytics />
    </MotionConfig>
  );
}

export default api.withTRPC(App);
