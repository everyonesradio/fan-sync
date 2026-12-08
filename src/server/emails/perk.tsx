// ** React/Next.js Imports
import * as React from "react";

// ** Third-Party Imports
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type PerkUnlockedEmailProps = {
  artistName: string;
  tierName: string;
  title: string;
  kind: string;
  description: string | null;
  endsAt: string | null;
  accent: string;
  licenseUrl: string;
  lostUrl: string;
  unsubscribeUrl: string;
  postalAddress: string;
};

const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const sans = "Archivo, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export const perkUnlockedSubject = (artistName: string, title: string) =>
  `${artistName} unlocked something for you: ${title}`;

/** We never email a manage link (the token isn't stored), so point to /lost. */
export const PerkUnlockedEmail = (p: PerkUnlockedEmailProps) => (
  <Html lang='en'>
    <Head />
    <Preview>{`For ${p.tierName}: ${p.title}`}</Preview>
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
          {`${p.artistName.toUpperCase()} · ${p.tierName.toUpperCase()}`}
        </Text>
        <Text
          style={{
            color: "#F4F3EC",
            fontSize: 32,
            lineHeight: "36px",
            fontWeight: 800,
            margin: "0 0 12px",
          }}
        >
          {p.title}
        </Text>
        <Text style={{ color: "#C9C8BE", fontSize: 16, lineHeight: "24px" }}>
          {p.description ??
            (p.kind === "presale"
              ? "Your presale code is waiting on your license."
              : "It's waiting for you on your license.")}
          {p.endsAt ? ` Open it before ${p.endsAt}.` : ""}
        </Text>
        <Text style={{ color: "#C9C8BE", fontSize: 16, lineHeight: "24px" }}>
          Open the manage link from your license email. If you can&apos;t find
          it, we&apos;ll send you a fresh one.
        </Text>
        <Section style={{ margin: "20px 0 8px" }}>
          <Button
            href={p.lostUrl}
            style={{
              display: "block",
              background: p.accent,
              color: "#0B0B08",
              fontWeight: 700,
              fontSize: 16,
              padding: "14px 22px",
              borderRadius: 999,
              textAlign: "center",
            }}
          >
            Get my manage link
          </Button>
        </Section>
        <Text style={{ margin: "8px 0 0" }}>
          <Link href={p.licenseUrl} style={{ color: "#8A897F", fontSize: 14 }}>
            See your license
          </Link>
        </Text>
        <Text
          style={{
            color: "#5E5D55",
            fontSize: 12,
            lineHeight: "18px",
            margin: "16px 0 0",
          }}
        >
          You&apos;re getting this because you asked for email about{" "}
          {p.artistName}.{" "}
          <Link href={p.unsubscribeUrl} style={{ color: "#8A897F" }}>
            Unsubscribe
          </Link>
          <br />
          {p.postalAddress}
        </Text>
      </Container>
    </Body>
  </Html>
);

export default PerkUnlockedEmail;
