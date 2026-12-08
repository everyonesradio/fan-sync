// ** Custom Components, Hooks, Utils, etc.
import { sign, verifySignature } from "@/server/security/tokens";

export const SESSION_COOKIE = "fs_artist";
/** Artists stay signed in for 30 days on a device. */
export const SESSION_DAYS = 30;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();

/** `email.expiry.signature`, signed with APP_SECRET. Stateless: nothing to store. */
export function createSession(email: string, now = Date.now()) {
  const exp = now + SESSION_DAYS * 86_400_000;
  const body = `${b64(email.toLowerCase())}.${exp}`;
  return `${body}.${sign("session", body)}`;
}

export function readSession(value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [email, exp, signature] = parts as [string, string, string];
  const body = `${email}.${exp}`;
  if (!verifySignature("session", body, signature)) return null;
  if (!/^\d+$/.test(exp) || Number(exp) < now) return null;
  return unb64(email);
}

export function readCookie(header: string | undefined, name: string) {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

export function sessionCookie(value: string, secure: boolean) {
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 86_400}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export const clearSessionCookie = () =>
  `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
