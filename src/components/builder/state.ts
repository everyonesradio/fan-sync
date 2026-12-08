// ** Custom Components, Hooks, Utils, etc.
import type { CardRegion } from "@/components/license";
import { checkAge } from "@/lib/age";
import type { CardFinish } from "@/lib/color";
import { fields } from "@/lib/license-schema";
import type { PhotoPresetId } from "@/lib/presets";
import type { Catalog } from "@/types/catalog";

export const STEPS = [
  "photo",
  "identity",
  "anthem",
  "signature",
  "issue",
] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABEL: Record<Step, string> = {
  photo: "Photo",
  identity: "You",
  anthem: "Anthem",
  signature: "Sign",
  issue: "Issue",
};

export const regionForStep = (step: Step): CardRegion | null =>
  step === "issue" ? null : step;

export type PhotoState = {
  previewUrl: string | null;
  /** An icon instead of a photo. previewUrl then points at the preset. */
  preset: PhotoPresetId | null;
  uploaded: { url: string; path: string } | null;
  uploading: boolean;
  error: string | null;
};

export type BuilderState = {
  step: Step;
  photo: PhotoState;
  name: string;
  username: string;
  city: string;
  anthem: Catalog | null;
  signaturePath: string;
  finish: CardFinish;
  email: string;
  birthDate: string;
  acceptTerms: boolean;
  marketingOptIn: boolean;
  artistOptIn: boolean;
  isPublic: boolean;
  honeypot: string;
  startedAt: number;
};

export const initialState = (): BuilderState => ({
  step: "photo",
  photo: {
    previewUrl: null,
    preset: null,
    uploaded: null,
    uploading: false,
    error: null,
  },
  name: "",
  username: "",
  city: "",
  anthem: null,
  signaturePath: "",
  finish: "artist",
  email: "",
  birthDate: "",
  acceptTerms: false,
  marketingOptIn: false,
  artistOptIn: false,
  isPublic: false,
  honeypot: "",
  startedAt: Date.now(),
});

export type Action =
  | { type: "go"; step: Step }
  | { type: "photo"; patch: Partial<PhotoState> }
  | { type: "set"; patch: Partial<Omit<BuilderState, "photo" | "step">> };

export function reducer(state: BuilderState, action: Action): BuilderState {
  switch (action.type) {
    case "go":
      return { ...state, step: action.step };
    case "photo":
      return { ...state, photo: { ...state.photo, ...action.patch } };
    case "set":
      return { ...state, ...action.patch };
  }
}

const ok = (
  schema: { safeParse: (v: unknown) => { success: boolean } },
  v: unknown
) => schema.safeParse(v).success;

/**
 * Which parts of the card are locked in. A photo is optional: without one the
 * card gets an icon, so it never blocks issuing.
 */
export function completion(s: BuilderState): Record<Step, boolean> {
  const photo = !!s.photo.previewUrl && !s.photo.error;
  const identity =
    ok(fields.name, s.name) &&
    ok(fields.username, s.username) &&
    ok(fields.city, s.city);
  const anthem = !!s.anthem;
  const signature = s.signaturePath.length >= 10;
  const issue =
    ok(fields.email, s.email) &&
    checkAge(s.birthDate).ok &&
    s.acceptTerms &&
    !s.photo.error &&
    identity &&
    anthem &&
    signature;
  return { photo, identity, anthem, signature, issue };
}

export const nextStep = (step: Step): Step =>
  STEPS[Math.min(STEPS.indexOf(step) + 1, STEPS.length - 1)];
export const prevStep = (step: Step): Step =>
  STEPS[Math.max(STEPS.indexOf(step) - 1, 0)];
