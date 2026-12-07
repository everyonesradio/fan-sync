// ** Third-Party Imports
import { randomBytes } from "crypto";

import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import sharp from "sharp";

// ** Custom Components, Hooks, Utils, etc.
import { storage } from "@lib/firebase";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
]);

export class UploadError extends Error {}

/**
 * Normalise a fan photo before it is stored:
 * - honour EXIF rotation, then drop all metadata (phones embed GPS location)
 * - square crop at 800px, JPEG, so share images stay light
 * - random object name, so uploads can't overwrite each other
 */
export async function uploadPhoto(input: Buffer, contentType: string) {
  if (!ALLOWED.has(contentType))
    throw new UploadError("Use a JPG, PNG, WebP or HEIC photo.");
  if (input.length > MAX_UPLOAD_BYTES)
    throw new UploadError("That photo is over 8 MB.");

  let output: Buffer;
  try {
    output = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(800, 800, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new UploadError("We couldn't read that image. Try another photo.");
  }

  const path = `licenses/${randomBytes(12).toString("hex")}.jpg`;
  const objectRef = ref(storage, path);
  await uploadBytes(objectRef, output, {
    contentType: "image/jpeg",
    cacheControl: "public, max-age=31536000, immutable",
  });
  const url = await getDownloadURL(objectRef);
  return { path, url };
}

export async function deletePhoto(path: string | null | undefined) {
  if (!path) return;
  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    console.error("photo delete failed", path, error);
  }
}

/** Only accept photo URLs that point at our own bucket and a path we issued. */
export function isOwnPhoto(url: string, path: string) {
  try {
    const u = new URL(url);
    return (
      u.hostname === "firebasestorage.googleapis.com" &&
      /^licenses\/[a-f0-9]{24}\.jpg$/.test(path) &&
      decodeURIComponent(u.pathname).endsWith(path)
    );
  } catch {
    return false;
  }
}
