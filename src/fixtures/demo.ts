/**
 * Fixture artist & catalog. Powers /a/demo/new and /styleguide without a database
 * or Spotify, so the builder can be reviewed and screenshotted anywhere.
 */
import type { CardData } from "@/components/license";
import type { Catalog } from "@/types/catalog";

const art = (hue: number, label: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},80%,55%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},70%,25%)"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="90" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2"/><circle cx="150" cy="150" r="12" fill="rgba(0,0,0,.6)"/><text x="20" y="280" font-family="monospace" font-size="18" fill="rgba(255,255,255,.85)">${label}</text></svg>`
  )}`;

export const DEMO_ARTIST = {
  id: "000000000000000000000000",
  slug: "demo",
  spotifyId: "4ufHiOJK9tL0y3QfNwGJ6l",
  name: "SGaWD",
  // Spotify artist image, as a real artist row would store it.
  imageUrl: "https://i.scdn.co/image/ab6761610000e5ebe0343d0b825afb379d8f1535",
  followers: 48_200,
  genres: ["alté", "afro r&b"],
  theme: {
    accent: "#E0532B",
    ink: "#24110A",
    paper: "#F7EFEA",
    glow: "#F2734F",
  },
  claimed: false,
  licenseCount: 1203,
};

const tracks: [string, string, string, number][] = [
  ["Siren Call", "Seddy Siren", "2024-03-08", 12],
  ["Velvet Hours", "Seddy Siren", "2024-03-08", 340],
  ["Lagos Rain", "Seddy Siren", "2024-03-08", 200],
  ["No Love Lost", "No Love Lost", "2023-10-20", 280],
  ["Holy Water", "Holy Water", "2023-05-12", 170],
  ["Sundown Sermon", "Sundown EP", "2022-11-04", 40],
  ["Gold Teeth", "Sundown EP", "2022-11-04", 50],
  ["Paper Planes Over Ikeja", "Sundown EP", "2022-11-04", 300],
];

export const DEMO_CATALOG: Catalog[] = tracks.map(
  ([name, album, date, hue], i) => ({
    id: `demo${String(i).padStart(18, "0")}`,
    name,
    preview_url: null,
    track_url: "https://open.spotify.com/",
    artists: [{ id: DEMO_ARTIST.spotifyId, name: DEMO_ARTIST.name }],
    images: [{ url: art(hue, album), width: 300, height: 300 }],
    album_name: album,
    album_type: album === name ? "single" : "album",
    album_group: "album",
    release_date: date,
  })
);

const avatar = (hue: number) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="hsl(${hue},35%,62%)"/><circle cx="100" cy="82" r="38" fill="hsl(${hue},30%,30%)"/><path d="M30 200c6-44 36-66 70-66s64 22 70 66z" fill="hsl(${hue},30%,30%)"/></svg>`
  )}`;

const SIG =
  "M20 60Q40 20 60 55T100 50Q120 30 130 58T170 45Q190 40 200 60T250 40L252 43Q232 62 210 64T170 52Q150 66 130 62T100 56Q80 68 60 60T24 63Z";

/** The sample license's id. Its card faces render in production (home hero). */
export const DEMO_SAMPLE_ID = "DEM00001204";

export const demoCard = (overrides: Partial<CardData> = {}): CardData => ({
  id: DEMO_SAMPLE_ID,
  number: 1204,
  artist: {
    name: DEMO_ARTIST.name,
    imageUrl: DEMO_ARTIST.imageUrl,
    claimed: false,
    theme: DEMO_ARTIST.theme,
  },
  photoUrl: avatar(20),
  name: "Ada Okafor",
  username: "adaokafor",
  city: "Lagos",
  anthem: {
    name: DEMO_CATALOG[0].name,
    albumName: DEMO_CATALOG[0].album_name,
    imageUrl: DEMO_CATALOG[0].images[0].url,
    releaseDate: DEMO_CATALOG[0].release_date,
    albumType: "album",
  },
  signaturePath: SIG,
  issuedAt: "2026-12-07T12:00:00.000Z",
  ...overrides,
});

export const DEMO_THEMES = [
  {
    name: "House",
    theme: {
      accent: "#DAE100",
      ink: "#12130A",
      paper: "#F4F3EC",
      glow: "#E8F040",
    },
  },
  { name: "Ember", theme: DEMO_ARTIST.theme },
  {
    name: "Tide",
    theme: {
      accent: "#2B8BE0",
      ink: "#0A1724",
      paper: "#EAF1F7",
      glow: "#4FA6F2",
    },
  },
  {
    name: "Orchid",
    theme: {
      accent: "#B23BD6",
      ink: "#1D0A24",
      paper: "#F4EAF7",
      glow: "#CB5FEB",
    },
  },
  {
    name: "Moss",
    theme: {
      accent: "#4C9A2A",
      ink: "#0F1A0A",
      paper: "#EEF5EA",
      glow: "#6FBE4B",
    },
  },
];

export { avatar as demoAvatar };
