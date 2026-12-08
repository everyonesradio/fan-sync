/* eslint-disable @next/next/no-img-element -- satori renders <img>, not next/image */

// ** Third-Party Imports
import { ImageResponse } from "next/og";

import { readFile } from "fs/promises";
import { join } from "path";

// ** Custom Components, Hooks, Utils, etc.
import {
  guillocheSvg,
  seedFrom,
  svgDataUri,
} from "@/components/license/guilloche";
import { qrPath } from "@/components/license/qr";
import { SIG_H, SIG_W } from "@/components/license/signature";
import type { CardData } from "@/components/license/types";
import { formatLicenseNumber, formatSerial } from "@/lib/slug";

export const FORMATS = {
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
  og: { width: 1200, height: 630 },
  /** Bare card faces with transparent corners: textures for the 3D card. */
  front: { width: 800, height: 1280 },
  back: { width: 800, height: 1280 },
} as const;

export const SHARE_FORMATS = ["story", "square", "og"] as const;
export const FACE_FORMATS = ["front", "back"] as const;

export type Format = keyof typeof FORMATS;

let fonts: Promise<
  {
    name: string;
    data: Buffer;
    weight: 400 | 500 | 700 | 900;
    style: "normal";
  }[]
> | null = null;

const loadFonts = () => {
  const dir = join(process.cwd(), "assets/fonts");
  fonts ??= Promise.all([
    readFile(join(dir, "archivo-500.woff")).then((data) => ({
      name: "Archivo",
      data,
      weight: 500 as const,
      style: "normal" as const,
    })),
    readFile(join(dir, "archivo-700.woff")).then((data) => ({
      name: "Archivo",
      data,
      weight: 700 as const,
      style: "normal" as const,
    })),
    readFile(join(dir, "archivo-900.woff")).then((data) => ({
      name: "Archivo",
      data,
      weight: 900 as const,
      style: "normal" as const,
    })),
    readFile(join(dir, "plex-mono-400.woff")).then((data) => ({
      name: "Plex",
      data,
      weight: 400 as const,
      style: "normal" as const,
    })),
  ]);
  return fonts;
};

const issued = (iso?: string | null) =>
  new Date(iso ?? Date.now())
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();

/** The card front at a given width (height = 1.6 × width). Satori: flexbox only. */
function Card({
  data,
  w,
  url,
  shadow = true,
}: {
  data: CardData;
  w: number;
  url: string;
  shadow?: boolean;
}) {
  const t = data.artist.theme;
  const band = t.band ?? t.paper;
  const u = w / 100; // 1 "cqw"
  const h = w * 1.6;
  const pattern = svgDataUri(
    guillocheSvg({
      seed: seedFrom(data.number ?? data.username ?? ""),
      width: 320,
      height: 512,
      color: t.accent,
      opacity: 0.5,
    })
  );
  const qr = qrPath(url);
  const label = {
    fontFamily: "Plex",
    fontSize: 2.4 * u,
    letterSpacing: 0.3 * u,
    textTransform: "uppercase" as const,
    opacity: 0.6,
  };

  return (
    <div
      style={{
        width: w,
        height: h,
        display: "flex",
        position: "relative",
        borderRadius: 5.6 * u,
        overflow: "hidden",
        background: t.paper,
        color: t.ink,
        boxShadow: shadow
          ? `0 ${6 * u}px ${14 * u}px rgba(0,0,0,0.45)`
          : "none",
      }}
    >
      <img
        src={pattern}
        width={w}
        height={h}
        style={{ position: "absolute", top: 0, left: 0 }}
        alt=''
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: w,
          height: 44 * u,
          display: "flex",
          background: t.accent,
        }}
      >
        {data.artist.imageUrl && (
          <img
            src={data.artist.imageUrl}
            width={w}
            height={44 * u}
            style={{
              objectFit: "cover",
              objectPosition: "top",
              opacity: 0.55,
              filter: "grayscale(1)",
            }}
            alt=''
          />
        )}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: w,
            height: 44 * u,
            backgroundImage: `linear-gradient(to bottom, transparent 40%, ${t.paper})`,
          }}
        />
      </div>

      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: w,
          height: h,
          padding: 5 * u,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: 66 * u,
            }}
          >
            <div style={{ ...label, color: band, opacity: 1 }}>FAN LICENSE</div>
            <div
              style={{
                fontSize: 10 * u,
                fontWeight: 900,
                lineHeight: 0.95,
                color: band,
                textTransform: "uppercase",
                letterSpacing: -0.2 * u,
              }}
            >
              {data.artist.name}
            </div>
          </div>
          <div
            style={{
              ...label,
              opacity: 1,
              fontSize: 2.2 * u,
              padding: `${0.9 * u}px ${2.2 * u}px`,
              borderRadius: 99 * u,
              color: data.artist.claimed ? (t.onAccent ?? t.ink) : band,
              background: data.artist.claimed ? t.accent : "transparent",
              border: data.artist.claimed
                ? "none"
                : `${0.3 * u}px solid ${band}`,
            }}
          >
            {data.artist.claimed ? "OFFICIAL" : "UNOFFICIAL"}
          </div>
        </div>

        <div style={{ display: "flex", marginTop: "auto", gap: 4 * u }}>
          <div
            style={{
              display: "flex",
              width: 36 * u,
              height: 36 * u,
              borderRadius: 3 * u,
              border: `${u}px solid ${t.paper}`,
              overflow: "hidden",
              background: t.ink,
            }}
          >
            {data.photoUrl && (
              <img
                src={data.photoUrl}
                width={34 * u}
                height={34 * u}
                style={{ objectFit: "cover" }}
                alt=''
              />
            )}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              gap: 2 * u,
              paddingBottom: u,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={label}>NO.</div>
              <div style={{ fontFamily: "Plex", fontSize: 4.4 * u }}>
                {formatSerial(data.number)}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={label}>ISSUED</div>
              <div style={{ fontFamily: "Plex", fontSize: 3.4 * u }}>
                {issued(data.issuedAt)}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 4 * u,
            fontSize: 8.5 * u,
            fontWeight: 900,
            textTransform: "uppercase",
            letterSpacing: -0.2 * u,
          }}
        >
          @{data.username}
        </div>
        <div style={{ display: "flex", gap: 3 * u, marginTop: 1.5 * u }}>
          <div
            style={{ display: "flex", flexDirection: "column", width: 42 * u }}
          >
            <div style={label}>CITY</div>
            <div style={{ fontFamily: "Plex", fontSize: 3.6 * u }}>
              {data.city}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={label}>FAN</div>
            <div style={{ fontFamily: "Plex", fontSize: 3.6 * u }}>
              {formatLicenseNumber(data.number)}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 3 * u,
            marginTop: 4 * u,
            padding: 2 * u,
            borderRadius: 2.5 * u,
            background: t.ink,
            color: t.paper,
          }}
        >
          <div
            style={{
              display: "flex",
              width: 12 * u,
              height: 12 * u,
              borderRadius: 1.5 * u,
              overflow: "hidden",
              background: t.accent,
            }}
          >
            {data.anthem?.imageUrl && (
              <img
                src={data.anthem.imageUrl}
                width={12 * u}
                height={12 * u}
                alt=''
              />
            )}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                ...label,
                color: t.accent,
                opacity: 1,
                fontSize: 2.2 * u,
              }}
            >
              ANTHEM
            </div>
            <div style={{ fontSize: 4 * u, fontWeight: 700, lineHeight: 1.1 }}>
              {data.anthem?.name ?? ""}
            </div>
            <div
              style={{ fontFamily: "Plex", fontSize: 2.6 * u, opacity: 0.6 }}
            >
              {data.anthem
                ? `${data.anthem.albumName} · ${data.anthem.releaseDate.slice(0, 4)}`
                : ""}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              background: "#fff",
              padding: u,
              borderRadius: u,
            }}
          >
            <svg
              width={11 * u}
              height={11 * u}
              viewBox={`0 0 ${qr.size} ${qr.size}`}
            >
              <path d={qr.d} fill='#0B0B08' />
            </svg>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            position: "relative",
            height: 16 * u,
            marginTop: 3 * u,
            borderBottom: `${0.3 * u}px dashed ${t.ink}66`,
          }}
        >
          {data.signaturePath ? (
            <svg
              width={w - 10 * u}
              height={16 * u}
              viewBox={`0 0 ${SIG_W} ${SIG_H}`}
            >
              <path d={data.signaturePath} fill={t.ink} />
            </svg>
          ) : data.signatureImage ? (
            <img
              src={data.signatureImage}
              height={16 * u}
              style={{ objectFit: "contain" }}
              alt=''
            />
          ) : null}
        </div>
        <div style={{ ...label, fontSize: 2 * u, marginTop: 0.6 * u }}>
          HOLDER SIGNATURE
        </div>
      </div>
    </div>
  );
}

/** The card back: serial, QR and the certifies line. Mirrors CardBack in CardFaces. */
function CardBackImage({
  data,
  w,
  url,
}: {
  data: CardData;
  w: number;
  url: string;
}) {
  const t = data.artist.theme;
  const u = w / 100;
  const h = w * 1.6;
  const pattern = svgDataUri(
    guillocheSvg({
      seed: seedFrom(`${data.number ?? 0}-back`),
      width: 320,
      height: 512,
      color: t.accent,
      opacity: 0.6,
    })
  );
  const qr = qrPath(url);
  const longest = Math.max(
    (data.username ?? "").length + 1,
    data.artist.name.length + 1
  );
  const label = {
    fontFamily: "Plex",
    fontSize: 2.4 * u,
    letterSpacing: 0.3 * u,
    textTransform: "uppercase" as const,
    opacity: 0.6,
  };
  return (
    <div
      style={{
        width: w,
        height: h,
        display: "flex",
        position: "relative",
        borderRadius: 5.6 * u,
        overflow: "hidden",
        background: t.paper,
        color: t.ink,
        fontFamily: "Archivo",
      }}
    >
      <img
        src={pattern}
        width={w}
        height={h}
        style={{ position: "absolute", top: 0, left: 0 }}
        alt=''
      />
      <div
        style={{
          position: "absolute",
          top: 8 * u,
          left: 0,
          width: w,
          height: 13 * u,
          background: t.ink,
        }}
      />
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: w,
          height: h,
          padding: 5 * u,
          paddingTop: 26 * u,
        }}
      >
        <div style={label}>LICENSE NO.</div>
        <div
          style={{
            fontSize: 16 * u,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: -0.4 * u,
          }}
        >
          {formatSerial(data.number)}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 4 * u,
            marginTop: 4 * u,
          }}
        >
          <div
            style={{
              display: "flex",
              background: "#fff",
              padding: 2.5 * u,
              borderRadius: 2 * u,
            }}
          >
            <svg
              width={34 * u}
              height={34 * u}
              viewBox={`0 0 ${qr.size} ${qr.size}`}
            >
              <path d={qr.d} fill='#0B0B08' />
            </svg>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              // Explicit lines: satori's wrapping is unreliable beside the QR.
              // Long handles or names step the size down to stay on the card.
              width: 46 * u,
              fontSize: (longest > 20 ? 2.8 : 3.4) * u,
              fontWeight: 500,
              lineHeight: 1.35,
              paddingBottom: u,
            }}
          >
            <div>This card certifies that</div>
            <div
              style={{ fontWeight: 700 }}
            >{`@${data.username ?? "you"}`}</div>
            <div>{`is fan ${formatLicenseNumber(data.number)} of`}</div>
            <div style={{ fontWeight: 700 }}>{`${data.artist.name}.`}</div>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
            gap: 2 * u,
          }}
        >
          <div
            style={{
              fontFamily: "Plex",
              fontSize: 2.2 * u,
              lineHeight: 1.6,
              opacity: 0.7,
            }}
          >
            {data.artist.claimed
              ? `Official FanSync license, claimed by ${data.artist.name}.`
              : `Fan-made collectible. Not affiliated with or endorsed by ${data.artist.name}. No cash value.`}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{
                fontSize: 6 * u,
                fontWeight: 900,
                textTransform: "uppercase",
              }}
            >
              FanSync
            </div>
            <div style={{ ...label, fontSize: 2 * u }}>BY EVERYONE</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function renderLicenseImage(
  data: CardData,
  format: Format,
  url: string
) {
  const { width, height } = FORMATS[format];
  const t = data.artist.theme;
  const headline = `FAN ${formatLicenseNumber(data.number)} OF ${data.artist.name.toUpperCase()}`;

  const backdrop = {
    width,
    height,
    display: "flex",
    background: `radial-gradient(circle at 30% 20%, ${t.glow}, ${t.accent} 45%, ${t.ink})`,
    fontFamily: "Archivo",
    color: t.paper,
  };

  let body: React.ReactElement;

  if (format === "front") {
    body = <Card data={data} w={width} url={url} shadow={false} />;
  } else if (format === "back") {
    body = <CardBackImage data={data} w={width} url={url} />;
  } else if (format === "og") {
    body = (
      <div style={{ ...backdrop, alignItems: "center", padding: 60, gap: 60 }}>
        <div style={{ display: "flex", transform: "rotate(-4deg)" }}>
          <Card data={data} w={270} url={url} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontFamily: "Plex", fontSize: 24, letterSpacing: 4 }}>
            FANSYNC
          </div>
          <div
            style={{
              fontSize: 84,
              fontWeight: 900,
              lineHeight: 0.95,
              marginTop: 16,
            }}
          >
            {headline}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 32,
              marginTop: 24,
              opacity: 0.85,
            }}
          >{`@${data.username ?? ""} · ${data.city ?? ""}`}</div>
        </div>
      </div>
    );
  } else {
    const cardW = format === "story" ? 760 : 520;
    body = (
      <div
        style={{
          ...backdrop,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: format === "story" ? 64 : 36,
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Plex",
            fontSize: 28,
            letterSpacing: 6,
          }}
        >
          FANSYNC · {data.artist.claimed ? "OFFICIAL" : "FAN-MADE"}
        </div>
        <div style={{ display: "flex", transform: "rotate(-3deg)" }}>
          <Card data={data} w={cardW} url={url} />
        </div>
        <div
          style={{
            display: "flex",
            fontSize: format === "story" ? 76 : 52,
            fontWeight: 900,
            textAlign: "center",
            lineHeight: 1,
            maxWidth: width - 120,
          }}
        >
          {headline}
        </div>
      </div>
    );
  }

  return new ImageResponse(body, { width, height, fonts: await loadFonts() });
}
