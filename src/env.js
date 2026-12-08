import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Secrets live in `server`. Nothing secret may start with NEXT_PUBLIC_,
 * because Next.js inlines those into the browser bundle.
 */
export const env = createEnv({
  shared: {
    NEXT_PUBLIC_BASE_URL: z.string().url(),
  },

  server: {
    DATABASE_URL: z.string().url(),

    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    /** Vercel Blob (fan photos). Optional: on Vercel, OIDC from the store connection works too. */
    BLOB_READ_WRITE_TOKEN: z.string().optional(),
    /** Private Blob store for unreleased audio (private listens). Separate from the public photo store. */
    PRIVATE_BLOB_READ_WRITE_TOKEN: z.string().optional(),
    SPOTIFY_CLIENT_ID: z.string(),
    SPOTIFY_CLIENT_SECRET: z.string(),

    // Signs edit links, unsubscribe links and hashes IPs for rate limiting.
    APP_SECRET: z.string().min(32),
    // Set by Vercel: production, preview or development. Unset locally.
    VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
    // Mock artist sign-in is off in production unless this is "true". Goes away with Clerk.
    MOCK_LOGIN: z.enum(["true", "false"]).optional(),
    // Lets the team hide reported licenses. Leave unset to disable moderation calls.
    ADMIN_SECRET: z.string().min(16).optional(),

    SENDGRID_API_KEY: z.string(),
    DEFAULT_MAIL_FROM: z.string(),
    // CAN-SPAM needs a physical postal address in every commercial email.
    MAIL_POSTAL_ADDRESS: z.string().default("Everyone · postal address TBD"),

    // Optional Cloudflare Turnstile. When unset, create relies on honeypot + timing + rate limits.
    TURNSTILE_SECRET_KEY: z.string().optional(),

    // setlist.fm API key for Shows (past shows fans add to their license). Optional: without it, there are no shows to add.
    SETLISTFM_API_KEY: z.string().optional(),

    // Order of preview sources: spotify,deezer,itunes. Deezer is off by default (see docs/previews.md).
    PREVIEW_PROVIDERS: z.string().default("spotify"),
  },

  client: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  },

  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV,

    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    // Connecting the store with prefix PRIVATE_BLOB gives this name; prefix
    // PRIVATE gives PRIVATE_READ_WRITE_TOKEN. Either works.
    PRIVATE_BLOB_READ_WRITE_TOKEN:
      process.env.PRIVATE_BLOB_READ_WRITE_TOKEN ??
      process.env.PRIVATE_READ_WRITE_TOKEN,
    SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,

    APP_SECRET: process.env.APP_SECRET,
    ADMIN_SECRET: process.env.ADMIN_SECRET,
    VERCEL_ENV: process.env.VERCEL_ENV,
    MOCK_LOGIN: process.env.MOCK_LOGIN,

    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    DEFAULT_MAIL_FROM: process.env.DEFAULT_MAIL_FROM,
    MAIL_POSTAL_ADDRESS: process.env.MAIL_POSTAL_ADDRESS,

    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,

    PREVIEW_PROVIDERS: process.env.PREVIEW_PROVIDERS,
    SETLISTFM_API_KEY: process.env.SETLISTFM_API_KEY,

    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  },

  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
