/**
 * Which way email goes out:
 * - "resend": RESEND_API_KEY is set (best for oneplush.lk once its domain is verified).
 * - "smtp":   SMTP_USER + SMTP_PASS are set, e.g. a Google Workspace / Gmail account with a
 *             16-character app password. A password that is still only x's counts as not set.
 * - "outbox": neither — development only; emails are written to .mail/ and shown at /dev/mail.
 */
export type MailTransport = "resend" | "smtp" | "outbox";

const filled = (v: string | undefined) => !!v && !/^x+$/i.test(v.replace(/\s/g, ""));

export function mailTransport(): MailTransport {
  if (filled(process.env.RESEND_API_KEY)) return "resend";
  if (filled(process.env.SMTP_USER) && filled(process.env.SMTP_PASS)) return "smtp";
  return "outbox";
}
