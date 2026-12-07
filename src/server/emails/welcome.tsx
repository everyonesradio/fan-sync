// ** React/Next.js Imports
import * as React from "react";

// ** Third-Party Imports
import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type WelcomeEmailProps = {
  firstName: string;
  username: string;
  artistName: string;
  number: string;
  anthem?: string | null;
  claimed: boolean;
  accent: string;
  licenseUrl: string;
  imageUrl: string;
  storyImageUrl: string;
  manageUrl: string;
  unsubscribeUrl: string;
  privacyUrl: string;
  postalAddress: string;
};

export const welcomeSubject = (artistName: string, number: string) =>
  `Your ${artistName} fan license ${number}`;

const mono = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const sans = "Archivo, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export const WelcomeEmail = (p: WelcomeEmailProps) => (
  <Html lang='en'>
    <Head />
    <Preview>
      {`Fan ${p.number} of ${p.artistName}. Your license is ready to share.`}
    </Preview>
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
          FANSYNC · ISSUED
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
          {p.firstName ? `${p.firstName}, you're` : "You're"} fan {p.number} of{" "}
          {p.artistName}.
        </Text>
        <Text
          style={{
            color: "#B8B7AE",
            fontSize: 16,
            lineHeight: "24px",
            margin: "0 0 24px",
          }}
        >
          {p.anthem ? `Anthem on file: “${p.anthem}”. ` : ""}
          Your license is below. Post it, send it, print it.
        </Text>

        <Link href={p.licenseUrl}>
          <Img
            src={p.imageUrl}
            alt={`Fan license for ${p.username}, fan ${p.number} of ${p.artistName}`}
            width='528'
            style={{
              width: "100%",
              maxWidth: 528,
              borderRadius: 16,
              display: "block",
            }}
          />
        </Link>

        <Section style={{ margin: "24px 0" }}>
          <Button
            href={p.licenseUrl}
            style={{
              background: p.accent,
              color: "#0B0B08",
              fontWeight: 700,
              fontSize: 16,
              padding: "14px 22px",
              borderRadius: 999,
            }}
          >
            Open my license
          </Button>
          <Text style={{ color: "#B8B7AE", fontSize: 14, margin: "12px 0 0" }}>
            Download for{" "}
            <Link href={p.storyImageUrl} style={{ color: "#F4F3EC" }}>
              stories
            </Link>
            {" · "}
            <Link href={p.imageUrl} style={{ color: "#F4F3EC" }}>
              square posts
            </Link>
          </Text>
        </Section>

        {!p.claimed && (
          <Text style={{ color: "#8A897F", fontSize: 13, lineHeight: "20px" }}>
            This is a fan-made license. {p.artistName} hasn&apos;t claimed their
            FanSync page yet, so it&apos;s not official or endorsed by them.
          </Text>
        )}

        <Hr style={{ borderColor: "#2A2A22", margin: "24px 0" }} />

        <Text
          style={{
            color: "#8A897F",
            fontSize: 13,
            lineHeight: "20px",
            margin: 0,
          }}
        >
          <Link href={p.manageUrl} style={{ color: "#F4F3EC" }}>
            Manage your license
          </Link>{" "}
          to change who sees it, download your data or delete it. Keep that link
          private: it works like a key.
        </Text>
        <Text
          style={{
            color: "#5E5D55",
            fontSize: 12,
            lineHeight: "18px",
            margin: "16px 0 0",
          }}
        >
          You got this because you made a license on FanSync.{" "}
          <Link href={p.unsubscribeUrl} style={{ color: "#8A897F" }}>
            Unsubscribe
          </Link>
          {" · "}
          <Link href={p.privacyUrl} style={{ color: "#8A897F" }}>
            Privacy
          </Link>
          <br />
          {p.postalAddress}
        </Text>
      </Container>
    </Body>
  </Html>
);

export default WelcomeEmail;
