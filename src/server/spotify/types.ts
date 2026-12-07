export type SpotifyImage = {
  url: string;
  height: number | null;
  width: number | null;
};

export type SpotifyArtistRef = {
  id: string;
  name: string;
  external_urls?: { spotify: string };
};

export type SpotifyArtist = SpotifyArtistRef & {
  images: SpotifyImage[];
  followers?: { total: number };
  genres?: string[];
  popularity?: number;
};

export type SpotifyPage<T> = {
  items: T[];
  next: string | null;
  total: number;
};

export type SpotifyAlbumSimple = {
  id: string;
  name: string;
  album_type: string;
  album_group?: string;
  release_date: string;
  images: SpotifyImage[];
  artists: SpotifyArtistRef[];
  total_tracks: number;
  external_urls: { spotify: string };
};

export type SpotifyTrackSimple = {
  id: string;
  name: string;
  preview_url: string | null;
  duration_ms: number;
  explicit: boolean;
  artists: SpotifyArtistRef[];
  external_urls: { spotify: string };
};

export type SpotifyAlbumFull = SpotifyAlbumSimple & {
  tracks: SpotifyPage<SpotifyTrackSimple>;
  external_ids?: { upc?: string; ean?: string };
};

export type SpotifyTrack = SpotifyTrackSimple & {
  album: SpotifyAlbumSimple;
  external_ids?: { isrc?: string };
};
