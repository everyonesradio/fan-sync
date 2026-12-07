// ** React/Next.js Imports
import React, { useState } from "react";

// ** Third-Party Imports
import { track } from "@vercel/analytics";
import { Check, Download, Link2, Share2 } from "lucide-react";

// ** Custom Components, Hooks, Utils, etc.
import { cn } from "@lib/utils";

type Props = {
  id: string;
  artistName: string;
  number?: number | null;
  className?: string;
};

export const imageUrl = (
  id: string,
  format: "story" | "square" | "og",
  download = false
) => `/api/og/license/${id}?format=${format}${download ? "&download=1" : ""}`;

/** Native share sheet on phones (with the image when supported), plus copy & downloads. */
export const ShareSheet = ({ id, artistName, number, className }: Props) => {
  const [copied, setCopied] = useState(false);
  const url =
    typeof window === "undefined"
      ? `/license/${id}`
      : `${window.location.origin}/license/${id}`;
  const text = `I'm fan #${number ?? ""} of ${artistName} on FanSync`;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  const share = async () => {
    track("license_shared", { via: "native" });
    try {
      const res = await fetch(imageUrl(id, "story"));
      const file = new File([await res.blob()], `fansync-${id}.png`, {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url });
        return;
      }
    } catch {
      // Fall back to sharing the link only.
    }
    try {
      await navigator.share({ title: "My FanSync license", text, url });
    } catch {
      /* dismissed */
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    track("license_shared", { via: "copy" });
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className='flex flex-wrap gap-2'>
        {canShare && (
          <button
            type='button'
            className='btn-primary'
            onClick={() => void share()}
          >
            <Share2 className='h-4 w-4' /> Share
          </button>
        )}
        <button
          type='button'
          className={canShare ? "btn-ghost" : "btn-primary"}
          onClick={() => void copy()}
        >
          {copied ? (
            <Check className='h-4 w-4' />
          ) : (
            <Link2 className='h-4 w-4' />
          )}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <div className='flex flex-wrap gap-2'>
        <a
          className='btn-ghost'
          href={imageUrl(id, "story", true)}
          download
          onClick={() => track("license_downloaded", { format: "story" })}
        >
          <Download className='h-4 w-4' /> Story 9:16
        </a>
        <a
          className='btn-ghost'
          href={imageUrl(id, "square", true)}
          download
          onClick={() => track("license_downloaded", { format: "square" })}
        >
          <Download className='h-4 w-4' /> Square
        </a>
      </div>
    </div>
  );
};
