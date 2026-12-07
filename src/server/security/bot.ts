// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

/** A real person takes longer than this to build a license. */
export const MIN_BUILD_MS = 8_000;

export type BotSignals = {
  /** Hidden field. People never see it, scripts fill it. */
  honeypot?: string;
  /** Epoch ms when the builder opened. */
  startedAt: number;
  turnstileToken?: string;
};

export function looksAutomated(
  { honeypot, startedAt }: BotSignals,
  now = Date.now()
) {
  if (honeypot && honeypot.trim() !== "") return "honeypot";
  if (!Number.isFinite(startedAt) || now - startedAt < MIN_BUILD_MS)
    return "too-fast";
  if (startedAt > now + 60_000) return "clock";
  return null;
}

export async function verifyTurnstile(token: string | undefined, ip: string) {
  if (!env.TURNSTILE_SECRET_KEY) return true;
  if (!token) return false;

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET_KEY,
          response: token,
          remoteip: ip,
        }),
      }
    );
    const json = (await res.json()) as { success: boolean };
    return json.success;
  } catch {
    return false;
  }
}
