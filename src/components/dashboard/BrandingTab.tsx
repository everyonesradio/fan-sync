// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { ImagePlus, Loader2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { LicenseCard } from "@/components/license";
import { demoCard } from "@/fixtures/demo";
import { themeFromAccent } from "@/lib/color";
import { api, type RouterOutputs } from "@/utils/trpc";

type Overview = RouterOutputs["dashboard"]["overview"];

export async function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body });
  const json = (await res.json()) as {
    url?: string;
    path?: string;
    error?: string;
  };
  if (!res.ok || !json.url || !json.path)
    throw new Error(json.error ?? "Upload failed. Try again.");
  return { url: json.url, path: json.path };
}

export const BrandingTab = ({ data }: { data: Overview }) => {
  const { artist } = data;
  const utils = api.useUtils();
  const [accent, setAccent] = useState(artist.theme.accent);
  const [header, setHeader] = useState<{ url: string; path: string } | null>(
    null
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const save = api.dashboard.updateBranding.useMutation({
    onSuccess: () => utils.dashboard.overview.invalidate(),
  });

  const theme = themeFromAccent(accent);
  const imageUrl = header?.url ?? artist.imageUrl;
  const dirty = accent !== artist.theme.accent || !!header;

  return (
    <div className='grid gap-10 md:grid-cols-[1fr_300px]'>
      <div className='space-y-8'>
        {!artist.claimed && (
          <p className='rounded-xl border border-graphite px-4 py-3 text-sm text-ash'>
            Changes go live once your page is official.
          </p>
        )}
        <section className='space-y-3'>
          <p className='type-label text-ash'>Card color</p>
          <div className='flex items-center gap-3'>
            <input
              type='color'
              value={accent}
              onChange={(e) => setAccent(e.target.value.toUpperCase())}
              className='h-12 w-16 cursor-pointer rounded-lg border border-graphite bg-carbon'
              aria-label='Card color'
            />
            <span className='font-mono text-sm'>{theme.accent}</span>
          </div>
          <p className='text-sm text-ash'>
            We set ink and paper from this color, so every card stays readable.
            Very gray picks fall back to FanSync volt.
          </p>
        </section>

        <section className='space-y-3'>
          <p className='type-label text-ash'>Header photo</p>
          <div className='flex flex-wrap gap-3'>
            <label className='btn-ghost cursor-pointer'>
              {uploading ? (
                <Loader2 className='h-4 w-4 animate-spin' />
              ) : (
                <ImagePlus className='h-4 w-4' />
              )}
              Upload a photo
              <input
                type='file'
                accept='image/*'
                className='sr-only'
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  setUploadError(null);
                  try {
                    setHeader(await uploadImage(file));
                  } catch (err) {
                    setUploadError((err as Error).message);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
            {artist.headerImageUrl && !header && (
              <button
                type='button'
                className='btn-ghost'
                disabled={save.isPending}
                onClick={() => save.mutate({ slug: artist.slug, header: null })}
              >
                Use my Spotify photo
              </button>
            )}
          </div>
          {uploadError && <p className='text-sm text-signal'>{uploadError}</p>}
          <p className='text-sm text-ash'>
            Without one, cards use your Spotify photo and update when it does.
          </p>
        </section>

        <div className='flex items-center gap-3'>
          <button
            type='button'
            className='btn-primary'
            disabled={!dirty || save.isPending}
            onClick={() =>
              save.mutate(
                {
                  slug: artist.slug,
                  ...(accent !== artist.theme.accent ? { accent } : {}),
                  ...(header ? { header } : {}),
                },
                { onSuccess: () => setHeader(null) }
              )
            }
          >
            Save look
          </button>
          {save.isSuccess && !dirty && (
            <span className='text-sm text-ash'>
              Saved. New cards use it now.
            </span>
          )}
          {save.error && (
            <span className='text-sm text-signal'>{save.error.message}</span>
          )}
        </div>
      </div>

      <div className='mx-auto w-[min(70vw,300px)]'>
        <p className='type-label mb-3 text-ash'>Preview</p>
        <LicenseCard
          flat
          data={demoCard({
            artist: {
              name: artist.name,
              imageUrl,
              claimed: artist.claimed,
              theme,
            },
          })}
        />
      </div>
    </div>
  );
};
