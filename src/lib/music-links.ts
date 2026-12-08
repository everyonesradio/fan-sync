/**
 * Links an artist shares as a private listen: a private SoundCloud link,
 * an unlisted YouTube video, a Dropbox file. We recognise the common
 * services so the listener can play in the page; anything else opens in a
 * new tab.
 */
export type MusicLink = {
  url: string;
  provider: string;
  /** Player URL for an iframe, when the service has one. */
  embedUrl: string | null;
};

const PROVIDERS: {
  name: string;
  hosts: string[];
  embed?: (u: URL) => string | null;
}[] = [
  {
    name: "SoundCloud",
    hosts: ["soundcloud.com", "on.soundcloud.com"],
    // Private links keep their secret token in the path, so pass the whole URL.
    embed: (u) =>
      u.hostname === "on.soundcloud.com"
        ? null
        : `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.toString())}&visual=false&show_comments=false&sharing=false&download=false`,
  },
  {
    name: "YouTube",
    hosts: ["youtube.com", "youtu.be", "music.youtube.com"],
    embed: (u) => {
      const id =
        u.hostname === "youtu.be"
          ? u.pathname.slice(1)
          : (u.searchParams.get("v") ?? "");
      return /^[\w-]{6,20}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}`
        : null;
    },
  },
  {
    name: "Spotify",
    hosts: ["open.spotify.com"],
    embed: (u) => {
      const m =
        /^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/(\w+)/.exec(
          u.pathname
        );
      return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
    },
  },
  {
    name: "Google Drive",
    hosts: ["drive.google.com"],
    embed: (u) => {
      const m = /^\/file\/d\/([\w-]+)/.exec(u.pathname);
      return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
    },
  },
  { name: "Dropbox", hosts: ["dropbox.com"] },
  { name: "Bandcamp", hosts: ["bandcamp.com"] },
  { name: "DISCO", hosts: ["disco.ac"] },
  { name: "Box", hosts: ["box.com", "app.box.com"] },
  { name: "WeTransfer", hosts: ["wetransfer.com", "we.tl"] },
  { name: "Apple Music", hosts: ["music.apple.com"] },
  { name: "Tidal", hosts: ["tidal.com", "listen.tidal.com"] },
];

const matches = (host: string, h: string) =>
  host === h || host.endsWith(`.${h}`);

/** Parses a pasted link. Only https links; returns null for anything else. */
export function parseMusicLink(raw: string): MusicLink | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !u.hostname.includes(".")) return null;
  if (u.username || u.password) return null;
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const p = PROVIDERS.find((x) => x.hosts.some((h) => matches(host, h)));
  return {
    url: u.toString(),
    provider: p?.name ?? host,
    embedUrl: p?.embed?.(u) ?? null,
  };
}
