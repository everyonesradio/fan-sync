// ** Custom Components, Hooks, Utils, etc.
import { fromLicense } from "@/components/license/fromLicense";
import { DEMO_SAMPLE_ID, demoCard } from "@/fixtures/demo";
import { demoAllowed } from "@/server/loaders";
import {
  FACE_FORMATS,
  FORMATS,
  renderLicenseImage,
  type Format,
} from "@/server/og/license-image";
import { publicLicense } from "@/server/services/licenses";
import type { License } from "@/types/api";
import prisma from "@lib/prisma";

export const runtime = "nodejs";

/** Satori only loads absolute URLs; local assets like /images/... need the origin. */
const absolute = <T extends string | null | undefined>(
  url: T,
  origin: string
): T => (url?.startsWith("/") ? `${origin}${url}` : url) as T;

/** /api/og/license/ABC12345678?format=story|square|og|front|back[&download=1] */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams, origin } = new URL(request.url);
  const format = (searchParams.get("format") ?? "og") as Format;
  if (!(format in FORMATS))
    return new Response("Unknown format", { status: 400 });

  const base = process.env.NEXT_PUBLIC_BASE_URL ?? origin;
  let data;

  // The sample card's faces texture the 3D card on the home page, so they work in
  // production too. Sample share images stay dev-only.
  const isFace = (FACE_FORMATS as readonly string[]).includes(format);
  if (id === DEMO_SAMPLE_ID && (isFace || demoAllowed())) {
    data = demoCard();
  } else {
    if (!/^[A-Z]{3}\d{8}$/.test(id))
      return new Response("Not found", { status: 404 });
    const fan = await prisma.fan.findUnique({
      where: { uuid: id },
      include: { artist: true },
    });
    if (!fan || fan.hidden || !fan.artist)
      return new Response("Not found", { status: 404 });
    data = fromLicense(publicLicense(fan, fan.artist) as unknown as License);
  }

  data = {
    ...data,
    photoUrl: absolute(data.photoUrl, origin),
    artist: {
      ...data.artist,
      imageUrl: absolute(data.artist.imageUrl, origin),
    },
    anthem: data.anthem && {
      ...data.anthem,
      imageUrl: absolute(data.anthem.imageUrl, origin),
    },
  };

  const image = await renderLicenseImage(data, format, `${base}/license/${id}`);
  const headers = new Headers(image.headers);
  headers.set(
    "Cache-Control",
    "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800"
  );
  if (searchParams.get("download")) {
    headers.set(
      "Content-Disposition",
      `attachment; filename="fansync-${id}-${format}.png"`
    );
  }
  return new Response(image.body, { status: 200, headers });
}
