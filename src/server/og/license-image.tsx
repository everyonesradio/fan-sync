/* eslint-disable @next/next/no-img-element -- satori renders <img>, not next/image */

// ** Third-Party Imports
import { readFile } from "fs/promises";
import { join } from "path";

import { ImageResponse } from "next/og";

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
} as const;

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
function Card({ data, w, url }: { data: CardData; w: number; url: string }) {
  const t = data.artist.theme;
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
        boxShadow: `0 ${6 * u}px ${14 * u}px rgba(0,0,0,0.45)`,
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
            <div style={{ ...label, color: t.paper, opacity: 1 }}>
              FAN LICENSE
            </div>
            <div
              style={{
                fontSize: 10 * u,
                fontWeight: 900,
                lineHeight: 0.95,
                color: t.paper,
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
              color: data.artist.claimed ? t.ink : t.paper,
              background: data.artist.claimed ? t.accent : "transparent",
              border: data.artist.claimed
                ? "none"
                : `${0.3 * u}px solid ${t.paper}`,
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

  if (format === "og") {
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
