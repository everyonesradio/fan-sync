import { z } from "zod";

import { CARD_FINISHES } from "./color";
import { PRESET_IDS } from "./presets";

/** Shared by the builder (instant feedback) and the server (the real check). */
export const fields = {
  name: z
    .string()
    .trim()
    .min(1, "Add your name")
    .max(40, "Keep it under 40 characters"),
  username: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@+/, ""))
    .pipe(
      z
        .string()
        .min(2, "At least 2 characters")
        .max(24, "Keep it under 24 characters")
        .regex(/^[a-zA-Z0-9._]+$/, "Letters, numbers, dots and underscores")
    ),
  city: z
    .string()
    .trim()
    .min(2, "Add your city")
    .max(40, "Keep it under 40 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("That email doesn't look right")
    .max(120),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Add your date of birth"),
};

/** SVG path data from the signature pad. Only path commands and numbers. */
export const signaturePath = z
  .string()
  .min(10, "Sign the card")
  .max(60_000, "That signature is too detailed")
  .regex(/^[MLQCZmlqcz0-9.,\s-]+$/, "Invalid signature");

export const anthemInput = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{22}$/),
});

export const createLicenseInput = z.object({
  artistId: z.string().regex(/^[a-f0-9]{24}$/),
  name: fields.name,
  username: fields.username,
  city: fields.city,
  email: fields.email,
  birthDate: fields.birthDate,
  /** An uploaded photo, or one of the icon presets. */
  photo: z.union([
    z.object({ url: z.string().url(), path: z.string().max(80) }),
    z.object({ preset: z.enum(PRESET_IDS) }),
  ]),
  signaturePath,
  anthem: anthemInput,
  acceptTerms: z.literal(true, { error: "Accept the terms to continue" }),
  marketingOptIn: z.boolean(),
  /** Share name & email with the artist's team. Only honoured for claimed artists. */
  artistOptIn: z.boolean().default(false),
  isPublic: z.boolean(),
  finish: z.enum(CARD_FINISHES).default("artist"),
  bot: z.object({
    honeypot: z.string().max(200).optional(),
    startedAt: z.number(),
    turnstileToken: z.string().max(4096).optional(),
  }),
});

export type CreateLicenseInput = z.input<typeof createLicenseInput>;

export const REPORT_REASONS = [
  { value: "not-me", label: "It uses my photo or name" },
  { value: "inappropriate", label: "Nudity, hate or violence" },
  { value: "harassment", label: "Harassment or bullying" },
  { value: "spam", label: "Spam or fake" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
