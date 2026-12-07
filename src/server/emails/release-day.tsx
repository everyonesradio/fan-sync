// ** React/Next.js Imports
import * as React from "react";

// ** Third-Party Imports
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type ReleaseDayEmailProps = {
  artistName: string;
  title: string;
  kind: string;
  coverUrl: string | null;
  accent: string;
  pageUrl: string;
  links: { label: string; url: string }[];
  unsubscribeUrl: string;
  postalAddress: string;
};

const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const sans = "Archivo, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export const releaseDaySubject = (artistName: string, title: string) =>
  `${title} by ${artistName} is out now`;

export const ReleaseDayEmail = (p: ReleaseDayEmailProps) => (
  <Html lang='en'>
    <Head />
    <Preview>{`${p.title} is out. Listen wherever you listen.`}</Preview>
    <Body
      style={{
        background: "#0B0B08",
        margin: 0,
        padding: "24px 0",
        fontFamily: sans,
      }}
    >
      <Container style={{ maxWidth: 560, margin: "0 auto", padding: "0 16px" }}>
        <Text
          style={{
            color: p.accent,
            fontFamily: mono,
            fontSize: 12,
            letterSpacing: 2,
            margin: "0 0 8px",
          }}
        >
          {`${p.artistName.toUpperCase()} · OUT NOW`}
        </Text>
        <Text
          style={{
            color: "#F4F3EC",
            fontSize: 32,
            lineHeight: "36px",
            fontWeight: 800,
            margin: "0 0 20px",
          }}
        >
          {p.title}
        </Text>
        {p.coverUrl && (
          <Link href={p.pageUrl}>
            <Img
              src={p.coverUrl}
              alt={`${p.title} cover`}
              width='528'
              style={{
                width: "100%",
                maxWidth: 528,
                borderRadius: 12,
                display: "block",
              }}
            />
          </Link>
        )}
        <Section style={{ margin: "24px 0 8px" }}>
          {p.links.map((l) => (
            <Button
              key={l.label}
              href={l.url}
              style={{
                display: "block",
                background: "#16160F",
                border: "1px solid #2A2A22",
                color: "#F4F3EC",
                fontWeight: 700,
                fontSize: 16,
                padding: "14px 22px",
                borderRadius: 999,
                marginBottom: 10,
                textAlign: "center",
              }}
            >
              {`Listen on ${l.label}`}
            </Button>
          ))}
        </Section>
        <Text
          style={{
            color: "#5E5D55",
            fontSize: 12,
            lineHeight: "18px",
            margin: "16px 0 0",
          }}
        >
          You asked FanSync to tell you when this {p.kind} came out. That&apos;s
          the only email you&apos;ll get about it.{" "}
          <Link href={p.unsubscribeUrl} style={{ color: "#8A897F" }}>
            Remove me
          </Link>
          <br />
          {p.postalAddress}
        </Text>
      </Container>
    </Body>
  </Html>
);

export default ReleaseDayEmail;
