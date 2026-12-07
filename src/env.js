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

    SPOTIFY_CLIENT_ID: z.string(),
    SPOTIFY_CLIENT_SECRET: z.string(),

    // Signs edit links, unsubscribe links and hashes IPs for rate limiting.
    APP_SECRET: z.string().min(32),
    // Lets the team hide reported licenses. Leave unset to disable moderation calls.
    ADMIN_SECRET: z.string().min(16).optional(),

    FIREBASE_API_KEY: z.string(),
    FIREBASE_AUTH_DOMAIN: z.string(),
    FIREBASE_PROJECT_ID: z.string(),
    FIREBASE_STORAGE_BUCKET: z.string(),
    FIREBASE_MESSAGING_SENDER_ID: z.string(),
    FIREBASE_APP_ID: z.string(),
    FIREBASE_MEASUREMENT_ID: z.string().optional(),

    SENDGRID_API_KEY: z.string(),
    DEFAULT_MAIL_FROM: z.string(),
    // CAN-SPAM needs a physical postal address in every commercial email.
    MAIL_POSTAL_ADDRESS: z.string().default("Everyone · postal address TBD"),

    // Optional Cloudflare Turnstile. When unset, create relies on honeypot + timing + rate limits.
    TURNSTILE_SECRET_KEY: z.string().optional(),

    // Order of preview sources: spotify,deezer,itunes. Deezer is off by default (see docs/previews.md).
    PREVIEW_PROVIDERS: z.string().default("spotify"),
  },

  client: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  },

  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV,

    SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,

    APP_SECRET: process.env.APP_SECRET,
    ADMIN_SECRET: process.env.ADMIN_SECRET,

    FIREBASE_API_KEY: process.env.FIREBASE_API_KEY,
    FIREBASE_AUTH_DOMAIN: process.env.FIREBASE_AUTH_DOMAIN,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_STORAGE_BUCKET: process.env.FIREBASE_STORAGE_BUCKET,
    FIREBASE_MESSAGING_SENDER_ID: process.env.FIREBASE_MESSAGING_SENDER_ID,
    FIREBASE_APP_ID: process.env.FIREBASE_APP_ID,
    FIREBASE_MEASUREMENT_ID: process.env.FIREBASE_MEASUREMENT_ID,

    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    DEFAULT_MAIL_FROM: process.env.DEFAULT_MAIL_FROM,
    MAIL_POSTAL_ADDRESS: process.env.MAIL_POSTAL_ADDRESS,

    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,

    PREVIEW_PROVIDERS: process.env.PREVIEW_PROVIDERS,

    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  },

  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
