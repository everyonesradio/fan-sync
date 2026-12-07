// ** Third-Party Imports
import { randomBytes } from "crypto";

import { del, head, put } from "@vercel/blob";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
]);
const PATH = /^licenses\/[a-f0-9]{24}\.jpg$/;
const BLOB_HOST = /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/;

export class UploadError extends Error {}

/**
 * Normalise a fan photo before it is stored:
 * - honour EXIF rotation, then drop all metadata (phones embed GPS location)
 * - square crop at 800px, JPEG, so share images stay light
 */
async function normalize(input: Buffer) {
  try {
    return await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(800, 800, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new UploadError("We couldn't read that image. Try another photo.");
  }
}

/**
 * Stores to the project's public Vercel Blob store. Credentials come from the
 * environment: BLOB_READ_WRITE_TOKEN, or OIDC on Vercel. The browser never
 * gets a token; uploads go through /api/upload.
 */
async function store(jpeg: Buffer) {
  // Random name: uploads can't collide or overwrite, and URLs can't be guessed.
  const path = `licenses/${randomBytes(12).toString("hex")}.jpg`;
  const blob = await put(path, jpeg, {
    access: "public",
    contentType: "image/jpeg",
    addRandomSuffix: false,
    cacheControlMaxAge: 31_536_000,
  });
  return { path: blob.pathname, url: blob.url };
}

export async function uploadPhoto(input: Buffer, contentType: string) {
  if (!ALLOWED.has(contentType))
    throw new UploadError("Use a JPG, PNG, WebP or HEIC photo.");
  if (input.length > MAX_UPLOAD_BYTES)
    throw new UploadError("That photo is over 8 MB.");
  return store(await normalize(input));
}

/** Legacy migration: copy a photo from its old URL through the same cleanup. */
export async function copyPhotoFromUrl(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new UploadError(`Fetch failed (${res.status})`);
  return store(await normalize(Buffer.from(await res.arrayBuffer())));
}

/** URL shape check: one of our license paths on a public Blob host. */
export function looksLikeOwnPhoto(url: string, path: string) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      BLOB_HOST.test(u.hostname) &&
      PATH.test(path) &&
      u.pathname === `/${path}`
    );
  } catch {
    return false;
  }
}

/**
 * Only accept photos we stored. The shape check alone would pass a URL on
 * someone else's Blob store, which would skip our EXIF stripping; `head` runs
 * with our store's credentials, so it only finds blobs in our store.
 */
export async function isOwnPhoto(url: string, path: string) {
  if (!looksLikeOwnPhoto(url, path)) return false;
  try {
    const blob = await head(url);
    return blob.pathname === path;
  } catch {
    return false;
  }
}

/** Removes a stored photo. Never throws: deleting the license matters more. */
export async function deletePhoto(
  url: string,
  path: string | null | undefined
) {
  if (!path || !looksLikeOwnPhoto(url, path)) return;
  try {
    await del(url);
  } catch (error) {
    console.error("photo delete failed", path, error);
  }
}
