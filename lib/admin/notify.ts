import "server-only";
import { createElement } from "react";
import { StaffAlert } from "@/emails/staff";
import type { StaffRole } from "@/lib/auth/rbac";
import { connectDb } from "@/lib/db/connect";
import { sendEmailSafe } from "@/lib/email/send";
import { SITE_URL } from "@/emails/layout";
import { Notification, type NotificationDoc } from "@/models/System";

/** The dashboard bell, and optionally an email to ADMIN_ALERT_EMAIL. Never breaks what caused it. */
export async function notifyStaff(n: {
  type: NotificationDoc["type"];
  title: string;
  body?: string;
  href?: string;
  /** Who sees it; everyone when left out. */
  roles?: StaffRole[];
  email?: boolean;
}): Promise<void> {
  try {
    await connectDb();
    await Notification.create({
      ...n,
      title: n.title.slice(0, 120),
      body: n.body?.slice(0, 400),
      roles: n.roles ?? [],
    });
  } catch (err) {
    console.error("notification not saved", err);
  }
  const to = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (n.email && to)
    await sendEmailSafe({
      to,
      subject: n.title,
      react: createElement(StaffAlert, {
        title: n.title,
        body: n.body ?? "",
        url: n.href ? `${SITE_URL}${n.href}` : undefined,
      }),
    });
}
