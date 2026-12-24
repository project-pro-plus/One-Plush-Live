"use server";

import { createElement } from "react";
import { ContactMessage } from "@/emails/staff";
import { notifyStaff } from "@/lib/admin/notify";
import { contactInput } from "@/lib/content/schemas";
import { sendEmail } from "@/lib/email/send";
import { rateLimit } from "@/lib/security/rate-limit";
import { requestInfo } from "@/lib/security/request";
import { verifyTurnstile } from "@/lib/security/turnstile";

export type ContactState = { status: "idle" | "error" | "success"; message: string; fields?: Record<string, string> };

const TOPICS: Record<string, string> = {
  order: "An order",
  product: "A product or shade",
  "pre-order": "A pre-order",
  wholesale: "Business / wholesale",
  other: "Something else",
};

/** Contact form → an email to the shop (reply goes straight to the customer) and a note in the admin. */
export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = contactInput.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    topic: formData.get("topic") ?? "other",
    message: formData.get("message") ?? "",
    turnstileToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return { status: "error", message: "Please check the highlighted fields.", fields };
  }
  if (String(formData.get("website") ?? ""))
    return { status: "success", message: "Thank you, we’ll be in touch soon." }; // honeypot
  const req = await requestInfo();
  const limited = await rateLimit("contact", req.ip);
  if (!limited.ok)
    return { status: "error", message: "You’ve sent a few messages already. Please try again later or WhatsApp us." };
  if (!(await verifyTurnstile(parsed.data.turnstileToken, req.ip)))
    return { status: "error", message: "We couldn’t confirm you’re not a robot. Please try again." };
  const d = parsed.data;
  const to = process.env.ADMIN_ALERT_EMAIL?.trim() || process.env.MAIL_REPLY_TO?.trim() || "hello@oneplush.lk";
  try {
    await sendEmail({
      to,
      subject: `Website message: ${TOPICS[d.topic]} — ${d.name}`,
      react: createElement(ContactMessage, {
        name: d.name,
        email: d.email,
        phone: d.phone,
        topic: TOPICS[d.topic],
        message: d.message,
      }),
      replyTo: d.email,
    });
  } catch (err) {
    console.error("contact email failed", err);
    return { status: "error", message: "Sorry, your message didn’t send. Please email or WhatsApp us instead." };
  }
  await notifyStaff({
    type: "system",
    title: `Message from ${d.name}`,
    body: `${TOPICS[d.topic]} · ${d.email}\n${d.message.slice(0, 300)}`,
  });
  return { status: "success", message: "Thank you, we’ll reply within one working day." };
}
