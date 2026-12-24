"use server";

import { z } from "zod";
import { subscribeNewsletter } from "@/lib/auth/service";
import { isDbConfigured } from "@/lib/db/connect";
import { requestInfo } from "@/lib/security/request";

export type NewsletterState = { status: "idle" | "error" | "success"; message: string };

const schema = z.strictObject({
  email: z.email("Please enter a valid email address.").max(254).trim().toLowerCase(),
  source: z.enum(["home", "footer", "popup", "checkout"]).catch("footer"),
  turnstileToken: z.string().max(4096).optional(),
});

/**
 * "The One Plush Circle" sign-up — double opt-in: a pending subscriber with a
 * hashed token is stored and a confirmation email is sent. Rate limited and
 * protected by Turnstile. The same reply is given whether or not the email is
 * already subscribed.
 */
export async function subscribeToNewsletter(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    source: formData.get("source") ?? "footer",
    turnstileToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Please enter a valid email address." };
  }
  if (!isDbConfigured()) {
    return { status: "error", message: "Sign-ups are not available yet. Please try again soon." };
  }
  const r = await subscribeNewsletter(
    parsed.data.email,
    parsed.data.source,
    parsed.data.turnstileToken,
    await requestInfo(),
  );
  return r.ok ? { status: "success", message: r.message ?? "" } : { status: "error", message: r.error };
}
