import { describe, expect, it } from "vitest";

import { looksAutomated, MIN_BUILD_MS } from "@/server/security/bot";
import { hitMemory } from "@/server/security/rate-limit";
import {
  hashIp,
  hashToken,
  newEditToken,
  newLicenseId,
  sign,
  verifyEditToken,
  verifySignature,
} from "@/server/security/tokens";

describe("bot signals", () => {
  const now = 1_000_000;
  it("flags honeypots and instant submits", () => {
    expect(looksAutomated({ honeypot: "http://spam", startedAt: 0 }, now)).toBe(
      "honeypot"
    );
    expect(looksAutomated({ startedAt: now - 500 }, now)).toBe("too-fast");
    expect(
      looksAutomated({ startedAt: now - MIN_BUILD_MS - 1 }, now)
    ).toBeNull();
  });
});

describe("rate limit (memory)", () => {
  it("blocks after the limit and resets after the window", () => {
    const cfg = { limit: 2, windowSec: 60 };
    expect(hitMemory("t:a", cfg, 0).ok).toBe(true);
    expect(hitMemory("t:a", cfg, 1).ok).toBe(true);
    expect(hitMemory("t:a", cfg, 2).ok).toBe(false);
    expect(hitMemory("t:a", cfg, 61_000).ok).toBe(true);
  });
});

describe("tokens", () => {
  it("stores only a hash of the edit token", () => {
    const { token, hash } = newEditToken();
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toContain(token);
    expect(verifyEditToken(token, hash)).toBe(true);
    expect(verifyEditToken(`${token}x`, hash)).toBe(false);
    expect(verifyEditToken(undefined, hash)).toBe(false);
  });

  it("signs unsubscribe links", () => {
    expect(
      verifySignature(
        "unsubscribe",
        "ABC12345678",
        sign("unsubscribe", "ABC12345678")
      )
    ).toBe(true);
    expect(
      verifySignature(
        "unsubscribe",
        "ABC12345679",
        sign("unsubscribe", "ABC12345678")
      )
    ).toBe(false);
  });

  it("never keeps raw IPs", () =>
    expect(hashIp("203.0.113.9")).not.toContain("203"));

  it("makes ids in the public format", () =>
    expect(newLicenseId()).toMatch(/^[A-Z]{3}\d{8}$/));
});

describe("looksLikeOwnPhoto", () => {
  const path = "licenses/0123456789abcdef01234567.jpg";
  it("accepts our license paths on a public Blob host", async () => {
    const { looksLikeOwnPhoto } = await import("@/server/services/storage");
    expect(
      looksLikeOwnPhoto(
        `https://abc123.public.blob.vercel-storage.com/${path}`,
        path
      )
    ).toBe(true);
  });
  it("rejects other hosts, mismatched paths and odd names", async () => {
    const { looksLikeOwnPhoto } = await import("@/server/services/storage");
    expect(looksLikeOwnPhoto(`https://evil.example/${path}`, path)).toBe(false);
    expect(
      looksLikeOwnPhoto(
        `https://abc123.public.blob.vercel-storage.com/licenses/ffffffffffffffffffffffff.jpg`,
        path
      )
    ).toBe(false);
    expect(
      looksLikeOwnPhoto(
        "https://abc123.public.blob.vercel-storage.com/x.jpg",
        "x.jpg"
      )
    ).toBe(false);
    expect(
      looksLikeOwnPhoto(
        `http://abc123.public.blob.vercel-storage.com/${path}`,
        path
      )
    ).toBe(false);
  });
});
