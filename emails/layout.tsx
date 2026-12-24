import { Body, Button, Container, Head, Hr, Html, Img, Link, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { SITE_URL as APP_SITE_URL } from "@/lib/config/app";

/** Shared branded frame for every ONE PLUSH email (ivory, ink, champagne; mobile-first single column). */

export const SITE_URL = APP_SITE_URL.replace(/\/$/, "");

const colors = { ivory: "#faf7f2", ink: "#1a1715", champagne: "#8a6d3b", line: "#e7e1d8", taupe: "#6e5f51" };
const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const sans = "Manrope, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{ backgroundColor: colors.ivory, margin: 0, padding: "24px 0", fontFamily: sans, color: colors.ink }}
      >
        <Container
          style={{ maxWidth: 560, margin: "0 auto", backgroundColor: "#ffffff", border: `1px solid ${colors.line}` }}
        >
          <Section style={{ padding: "32px 32px 8px", textAlign: "center" }}>
            <Img
              src={`${SITE_URL}/brand/oneplush-logo-mono.png`}
              alt="ONE PLUSH"
              width="160"
              style={{ margin: "0 auto" }}
            />
          </Section>
          <Section style={{ padding: "8px 32px 32px" }}>{children}</Section>
          <Hr style={{ borderColor: colors.line, margin: 0 }} />
          <Section style={{ padding: "20px 32px", textAlign: "center" }}>
            <Text style={{ fontSize: 12, lineHeight: "20px", color: colors.taupe, margin: 0 }}>
              ONE PLUSH · Colombo, Sri Lanka
              <br />
              <Link href="tel:+94777577576" style={{ color: colors.taupe }}>
                077 757 7576
              </Link>{" "}
              ·{" "}
              <Link href="mailto:hello@oneplush.lk" style={{ color: colors.taupe }}>
                hello@oneplush.lk
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <Text style={{ fontFamily: serif, fontSize: 30, lineHeight: "36px", fontWeight: 300, margin: "16px 0 12px" }}>
      {children}
    </Text>
  );
}

export function P({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <Text style={{ fontSize: 15, lineHeight: "24px", margin: "0 0 14px", color: muted ? colors.taupe : colors.ink }}>
      {children}
    </Text>
  );
}

export function CTA({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "24px 0" }}>
      <Button
        href={href}
        style={{
          backgroundColor: colors.ink,
          color: colors.ivory,
          fontSize: 12,
          letterSpacing: "0.16em",
          textTransform: "uppercase",
          padding: "16px 28px",
          textDecoration: "none",
        }}
      >
        {children}
      </Button>
      <Text
        style={{ fontSize: 12, lineHeight: "18px", color: colors.taupe, margin: "14px 0 0", wordBreak: "break-all" }}
      >
        Or paste this link into your browser: {href}
      </Text>
    </Section>
  );
}

export function Details({ rows }: { rows: [string, string][] }) {
  return (
    <Section style={{ backgroundColor: colors.ivory, padding: "14px 18px", margin: "8px 0 18px" }}>
      {rows.map(([k, v]) => (
        <Text key={k} style={{ fontSize: 13, lineHeight: "20px", margin: "2px 0" }}>
          <span style={{ color: colors.taupe }}>{k}:</span> {v}
        </Text>
      ))}
    </Section>
  );
}

/** A one-time code, large and easy to copy. */
export function Code({ children }: { children: string }) {
  return (
    <Text
      style={{
        fontSize: 32,
        lineHeight: "40px",
        letterSpacing: "0.3em",
        textAlign: "center",
        backgroundColor: colors.ivory,
        padding: "16px 0",
        margin: "8px 0 18px",
      }}
    >
      {children}
    </Text>
  );
}

export function SecurityNote() {
  return (
    <P muted>
      If this wasn’t you, please{" "}
      <Link href={`${SITE_URL}/account/forgot-password`} style={{ color: colors.champagne }}>
        reset your password
      </Link>{" "}
      and contact us on WhatsApp at 077 757 7576.
    </P>
  );
}
