import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { render } from "@react-email/components";
import type { ReactElement } from "react";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import { SMTP_HOST, SMTP_PORT } from "@/lib/config/app";
import { mailTransport } from "@/lib/email/transport";

/**
 * Transactional email (see lib/email/transport.ts for which way it goes):
 * - Resend (RESEND_API_KEY), from the verified oneplush.lk domain, or
 * - SMTP (SMTP_USER + SMTP_PASS), e.g. Google Workspace with an app password, or
 * - development with neither: written to .mail/ and shown at /dev/mail — nothing is sent.
 */
export const OUTBOX_DIR = path.join(process.cwd(), ".mail");

type Mail = { to: string; subject: string; react: ReactElement; from?: "hello" | "noreply"; replyTo?: string };

let client: Resend | null = null;
let smtp: Transporter | null = null;

/** Gmail only sends as the signed-in mailbox (or an alias added in Gmail), so the
 *  address comes from SMTP_FROM / SMTP_USER and only the display name from MAIL_FROM. */
function smtpSender(configured: string) {
  const name = configured.match(/^\s*"?([^"<]+?)"?\s*</)?.[1]?.trim() || "ONE PLUSH";
  const address = (process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();
  return { name, address };
}

function smtpClient(): Transporter {
  const port = SMTP_PORT;
  smtp ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465, // 465 = TLS from the start; 587 = STARTTLS (required below)
    requireTLS: true,
    auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASS!.replace(/\s/g, "") },
  });
  return smtp;
}

export async function sendEmail({
  to,
  subject,
  react,
  from = "noreply",
  replyTo: replyToOverride,
}: Mail): Promise<void> {
  const html = await render(react);
  const text = await render(react, { plainText: true });
  const sender =
    from === "hello"
      ? process.env.MAIL_FROM || "ONE PLUSH <hello@oneplush.lk>"
      : process.env.MAIL_NOREPLY || "ONE PLUSH <no-reply@oneplush.lk>";
  const replyTo = replyToOverride || process.env.MAIL_REPLY_TO || "hello@oneplush.lk";

  const transport = mailTransport();
  if (transport === "resend") {
    client ??= new Resend(process.env.RESEND_API_KEY!);
    const { error } = await client.emails.send({ from: sender, to, subject, html, text, replyTo });
    if (error) throw new Error(`Email not sent: ${error.message}`);
    return;
  }
  if (transport === "smtp") {
    try {
      await smtpClient().sendMail({ from: smtpSender(sender), to, subject, html, text, replyTo });
    } catch (err) {
      // Never pass on the server's reply in full: it can echo the account name.
      const code =
        (err as { code?: string; responseCode?: number }).responseCode ?? (err as { code?: string }).code ?? "unknown";
      throw new Error(`Email not sent (SMTP ${code}).`);
    }
    return;
  }

  if (process.env.NODE_ENV === "production")
    throw new Error("Email is not set up: add RESEND_API_KEY or SMTP_USER + SMTP_PASS.");

  await mkdir(OUTBOX_DIR, { recursive: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await writeFile(
    path.join(OUTBOX_DIR, `${id}.json`),
    JSON.stringify({ id, to, from: sender, subject, html, text, at: new Date().toISOString() }),
  );
  console.log(`✉  [dev outbox] "${subject}" → ${to}  (open /dev/mail)`);
}

/** Sends without letting an email outage break the user's request (logged instead). */
export async function sendEmailSafe(mail: Mail): Promise<void> {
  try {
    await sendEmail(mail);
  } catch (err) {
    console.error("email failed", mail.subject, err);
  }
}

export function formatWhen(d = new Date()): string {
  return (
    new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(d) +
    " (Sri Lanka time)"
  );
}
