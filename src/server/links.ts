// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

import { sign } from "./security/tokens";

const base = () => env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");

export const links = {
  license: (id: string) => `${base()}/license/${id}`,
  /** The edit token rides in the fragment so it never reaches server logs or referrers. */
  manage: (id: string, token: string) =>
    `${base()}/license/${id}/manage#t=${token}`,
  image: (id: string, format: "story" | "square" | "og" = "square") =>
    `${base()}/api/og/license/${id}?format=${format}`,
  unsubscribe: (id: string) =>
    `${base()}/unsubscribe?l=${id}&s=${sign("unsubscribe", id)}`,
  unsubscribeOneClick: (id: string) =>
    `${base()}/api/unsubscribe?l=${id}&s=${sign("unsubscribe", id)}`,
  privacy: () => `${base()}/privacy`,
};
