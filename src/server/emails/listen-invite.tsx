// ** React/Next.js Imports
import * as React from "react";

// ** Third-Party Imports
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Preview,
  Text,
} from "@react-email/components";

export type ListenInviteProps = {
  artistName: string;
  title: string;
  recipient: string;
  note: string | null;
  url: string;
  expires: string | null;
  accent: string;
  postalAddress: string;
};

const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const sans = "Archivo, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export const listenInviteSubject = (artistName: string, title: string) =>
  `${artistName} shared ${title} with you`;

/** Transactional: one private link, sent because the artist's team asked. */
export const ListenInviteEmail = (p: ListenInviteProps) => (
  <Html lang='en'>
    <Head />
    <Preview>{`A private listen of ${p.title}, just for you.`}</Preview>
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
          {`${p.artistName.toUpperCase()} · PRIVATE LISTEN`}
        </Text>
        <Text
          style={{
            color: "#F4F3EC",
            fontSize: 32,
            lineHeight: "36px",
            fontWeight: 800,
            margin: "0 0 16px",
          }}
        >
          {p.title}
        </Text>
        <Text
          style={{
            color: "#C9C8BE",
            fontSize: 16,
            lineHeight: "24px",
            margin: "0 0 16px",
          }}
        >
          {`Hi ${p.recipient}, ${p.artistName} wants you to hear this before it's out.`}
        </Text>
        {p.note && (
          <Text
            style={{
              color: "#C9C8BE",
              fontSize: 16,
              lineHeight: "24px",
              margin: "0 0 16px",
              borderLeft: `3px solid ${p.accent}`,
              paddingLeft: 12,
            }}
          >
            {p.note}
          </Text>
        )}
        <Button
          href={p.url}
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
          Listen now
        </Button>
        <Text
          style={{
            color: "#5E5D55",
            fontSize: 12,
            lineHeight: "18px",
            margin: "20px 0 0",
          }}
        >
          {`This link is just for you. Please don't forward it: the artist sees who listened.${p.expires ? ` It stops working on ${p.expires}.` : ""}`}
        </Text>
        <Text
          style={{
            color: "#5E5D55",
            fontSize: 12,
            lineHeight: "18px",
            margin: "8px 0 0",
          }}
        >
          {`Sent by FanSync for ${p.artistName}. ${p.postalAddress}`}
        </Text>
      </Container>
    </Body>
  </Html>
);
