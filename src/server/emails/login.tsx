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
  Section,
  Text,
} from "@react-email/components";

export type LoginEmailProps = {
  url: string;
  artistNames: string[];
  minutes: number;
};

const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const sans = "Archivo, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export const loginSubject = "Your FanSync dashboard link";

export const LoginEmail = (p: LoginEmailProps) => (
  <Html lang='en'>
    <Head />
    <Preview>{`Sign in to ${p.artistNames.join(", ")} on FanSync.`}</Preview>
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
            color: "#DAE100",
            fontFamily: mono,
            fontSize: 12,
            letterSpacing: 2,
            margin: "0 0 8px",
          }}
        >
          FANSYNC · ARTIST DASHBOARD
        </Text>
        <Text
          style={{
            color: "#F4F3EC",
            fontSize: 28,
            lineHeight: "32px",
            fontWeight: 800,
            margin: "0 0 16px",
          }}
        >
          Sign in to {p.artistNames.join(", ")}.
        </Text>
        <Section style={{ margin: "8px 0 24px" }}>
          <Button
            href={p.url}
            style={{
              background: "#DAE100",
              color: "#0B0B08",
              fontWeight: 700,
              fontSize: 16,
              padding: "14px 22px",
              borderRadius: 999,
            }}
          >
            Open my dashboard
          </Button>
        </Section>
        <Text style={{ color: "#8A897F", fontSize: 13, lineHeight: "20px" }}>
          The link works once and expires in {p.minutes} minutes. If you
          didn&apos;t ask for it, ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
);

export default LoginEmail;
