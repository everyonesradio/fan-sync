// ** Third-Party Imports
import { TRPCError } from "@trpc/server";

// ** Custom Components, Hooks, Utils, etc.
import { rateLimit } from "@/server/security/rate-limit";
import { hashIp } from "@/server/security/tokens";
import {
  MAX_UPLOAD_BYTES,
  UploadError,
  uploadPhoto,
} from "@/server/services/storage";

export const runtime = "nodejs";

/** Photo upload for the builder. Returns the Blob url & path the create call must echo back. */
export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  try {
    await rateLimit("upload", hashIp(ip));
  } catch (error) {
    if (error instanceof TRPCError)
      return Response.json({ error: error.message }, { status: 429 });
    throw error;
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_UPLOAD_BYTES + 64_000) {
    return Response.json(
      { error: "That photo is over 8 MB." },
      { status: 413 }
    );
  }

  // Vercel provides Blob credentials through the store connection (OIDC); local
  // dev needs the token. Say so plainly instead of a generic failure.
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL) {
    console.error(
      "upload: no BLOB_READ_WRITE_TOKEN. Run `vercel env pull .env.local`."
    );
    return Response.json(
      { error: "Photo storage isn't set up here yet." },
      { status: 503 }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File))
      return Response.json({ error: "No photo attached." }, { status: 400 });

    const result = await uploadPhoto(
      Buffer.from(await file.arrayBuffer()),
      file.type
    );
    return Response.json(result);
  } catch (error) {
    if (error instanceof UploadError)
      return Response.json({ error: error.message }, { status: 400 });
    console.error("upload failed", error);
    return Response.json(
      { error: "Upload failed. Try again." },
      { status: 500 }
    );
  }
}
