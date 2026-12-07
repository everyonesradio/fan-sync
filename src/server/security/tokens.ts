// ** Third-Party Imports
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "crypto";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

/** A fresh edit token. Only its hash is stored; the token goes to the fan by email. */
export function newEditToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function verifyEditToken(
  token: string | undefined,
  hash: string | null | undefined
) {
  if (!token || !hash) return false;
  return safeEqual(hashToken(token), hash);
}

/** Stateless signature for one-click links (unsubscribe). */
export const sign = (purpose: string, value: string) =>
  createHmac("sha256", env.APP_SECRET)
    .update(`${purpose}:${value}`)
    .digest("base64url")
    .slice(0, 32);

export const verifySignature = (
  purpose: string,
  value: string,
  signature: string
) => safeEqual(sign(purpose, value), signature);

/** Salted IP hash, so rate limits and reports never store raw IPs. */
export const hashIp = (ip: string) =>
  createHmac("sha256", env.APP_SECRET)
    .update(`ip:${ip}`)
    .digest("hex")
    .slice(0, 24);

/** Short public license id: 3 letters + 8 digits, like the original format. */
export function newLicenseId() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  // randomInt rejects out-of-range draws, so every character is equally likely.
  let id = "";
  for (let i = 0; i < 3; i++) id += letters[randomInt(letters.length)];
  for (let i = 0; i < 8; i++) id += String(randomInt(10));
  return id;
}
