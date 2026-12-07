// ** React/Next.js Imports
import localFont from "next/font/local";

// Bundled with the app (assets/fonts, OFL), so builds never fetch fonts.
export const archivo = localFont({
  src: "../../assets/fonts/archivo-wdth.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  style: "normal",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const plexMono = localFont({
  src: [
    { path: "../../assets/fonts/plex-mono-400.woff2", weight: "400" },
    { path: "../../assets/fonts/plex-mono-500.woff2", weight: "500" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
});
