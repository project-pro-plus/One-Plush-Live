import "server-only";
import { randomInt } from "node:crypto";
import { trusted } from "mongoose";
import { after } from "next/server";
import { createElement } from "react";
import { DeletionRequested, EmailChangeCode, EmailChanged } from "@/emails/auth";
import { notifyStaff } from "@/lib/admin/notify";
import { deriveToken, safeEqual } from "@/lib/auth/crypto";
import { verifyPassword } from "@/lib/auth/password";
import { revokeAllSessions } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/connect";
import { formatWhen, sendEmail, sendEmailSafe } from "@/lib/email/send";
import { logSecurityEvent } from "@/lib/security/events";
import { rateLimit, retryText, type LimitName } from "@/lib/security/rate-limit";
import type { RequestInfo } from "@/lib/security/request";
import { Newsletter } from "@/models/Commerce";
import { User } from "@/models/User";

export type AccountResult = { ok: true; message: string } | { ok: false; error: string; field?: string };

const CODE_MINUTES = 15;
const CODE_TRIES = 5;
const codeHash = (userId: string, email: string, code: string) =>
  deriveToken("email-change", `${userId}:${email}:${code}`);

async function limited(name: LimitName, key: string): Promise<AccountResult | null> {
  const r = await rateLimit(name, key);
  return r.ok ? null : { ok: false, error: `Too many attempts. Please try again ${retryText(r.retryAfterSec)}.` };
}

/** Keeps the newsletter list in step with the account's choice (the email is already verified). */
async function syncNewsletter(email: string, userId: string, optIn: boolean) {
  if (optIn)
    await Newsletter.updateOne(
      { email },
      {
        $set: { status: "subscribed", user: userId, confirmedAt: new Date(), source: "account" },
        $unset: { unsubscribedAt: 1 },
      },
      { upsert: true },
    );
  else
    await Newsletter.updateOne(
      { email, status: trusted({ $ne: "unsubscribed" }) },
      { $set: { status: "unsubscribed", unsubscribedAt: new Date() } },
    );
}

export async function updateProfile(
  userId: string,
  d: { firstName: string; lastName: string; phone: string; marketingOptIn: boolean },
): Promise<AccountResult> {
  const blocked = await limited("account", userId);
  if (blocked) return blocked;
  await connectDb();
  const u = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        firstName: d.firstName,
        lastName: d.lastName,
        marketingOptIn: d.marketingOptIn,
        ...(d.phone ? { phone: d.phone } : {}),
      },
      ...(d.phone ? {} : { $unset: { phone: 1 } }),
    },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!u) return { ok: false, error: "Please sign in again." };
  await syncNewsletter(u.email, userId, d.marketingOptIn);
  return { ok: true, message: "Saved." };
}

/** Step 1: the password, then a code to the new address. Nothing changes until it's entered. */
export async function requestEmailChange(
  userId: string,
  email: string,
  password: string,
  req: RequestInfo,
): Promise<AccountResult> {
  const blocked = await limited("emailChange", userId);
  if (blocked) return blocked;
  await connectDb();
  const u = await User.findById(userId).select("+passwordHash email firstName");
  if (!u || !(await verifyPassword(u.passwordHash, password)))
    return { ok: false, field: "password", error: "That password isn’t right." };
  if (email === u.email) return { ok: false, field: "email", error: "That’s already your email address." };
  if (await User.exists({ email }))
    return { ok: false, field: "email", error: "That email can’t be used. Please choose another." };
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  u.set({
    pendingEmail: email,
    emailCodeHash: codeHash(userId, email, code),
    emailCodeExp: new Date(Date.now() + CODE_MINUTES * 60_000),
    emailCodeTries: 0,
  });
  await u.save();
  try {
    await sendEmail({
      to: email,
      subject: "Confirm your new ONE PLUSH email",
      react: createElement(EmailChangeCode, { firstName: u.firstName, code, minutes: CODE_MINUTES }),
    });
  } catch (err) {
    console.error("email change code failed", err);
    return { ok: false, error: "We couldn’t email the code just now. Please try again in a moment." };
  }
  await logSecurityEvent("2fa_code_sent", req, { user: userId, email, meta: { purpose: "email-change" } });
  return { ok: true, message: `We’ve sent a 6-digit code to ${email}.` };
}

/** Step 2: the code proves the new address is theirs. Other devices are signed out. */
export async function confirmEmailChange(
  userId: string,
  sessionId: string,
  code: string,
  req: RequestInfo,
): Promise<AccountResult> {
  const blocked = await limited("emailChange", userId);
  if (blocked) return blocked;
  await connectDb();
  const u = await User.findOneAndUpdate(
    { _id: userId, emailCodeExp: trusted({ $gt: new Date() }), emailCodeTries: trusted({ $lt: CODE_TRIES }) },
    { $inc: { emailCodeTries: 1 } },
    { returnDocument: "after" },
  ).select("+pendingEmail +emailCodeHash email firstName marketingOptIn");
  if (!u?.pendingEmail || !u.emailCodeHash)
    return { ok: false, field: "code", error: "This code has expired or was tried too many times. Start again." };
  if (!safeEqual(u.emailCodeHash, codeHash(userId, u.pendingEmail, code)))
    return { ok: false, field: "code", error: "That code isn’t right. Check the latest email from us." };
  const oldEmail = u.email;
  const newEmail = u.pendingEmail;
  try {
    await User.updateOne(
      { _id: userId },
      {
        $set: { email: newEmail, emailVerified: true, emailVerifiedAt: new Date() },
        $unset: { pendingEmail: 1, emailCodeHash: 1, emailCodeExp: 1, emailCodeTries: 1 },
      },
    );
  } catch (err) {
    if ((err as { code?: number }).code === 11000)
      return { ok: false, field: "code", error: "That email can’t be used. Please choose another." };
    throw err;
  }
  if (u.marketingOptIn) {
    await syncNewsletter(oldEmail, userId, false);
    await syncNewsletter(newEmail, userId, true);
  }
  await revokeAllSessions(userId, sessionId);
  await logSecurityEvent("email_changed", req, { user: userId, email: newEmail, meta: { from: oldEmail } });
  after(() =>
    sendEmailSafe({
      to: oldEmail,
      subject: "Your ONE PLUSH email address was changed",
      react: createElement(EmailChanged, {
        firstName: u.firstName,
        newEmail,
        device: req.device,
        ip: req.ip,
        when: formatWhen(),
      }),
    }),
  );
  return { ok: true, message: "Your email address is changed. Other devices have been signed out." };
}

/** Records the request; staff carry it out from Admin → Customers within 30 days. */
export async function requestDeletion(userId: string, password: string, req: RequestInfo): Promise<AccountResult> {
  const blocked = await limited("account", userId);
  if (blocked) return blocked;
  await connectDb();
  const u = await User.findById(userId).select("+passwordHash email firstName lastName deletionRequestedAt");
  if (!u || !(await verifyPassword(u.passwordHash, password)))
    return { ok: false, field: "password", error: "That password isn’t right." };
  if (!u.deletionRequestedAt) {
    u.deletionRequestedAt = new Date();
    await u.save();
    await logSecurityEvent("account_deletion_requested", req, { user: userId, email: u.email });
    after(async () => {
      await notifyStaff({
        type: "system",
        title: `Account deletion request: ${u.firstName} ${u.lastName}`,
        body: `${u.email} asked for their account to be deleted. Please complete it within 30 days.`,
        href: `/admin/customers/${userId}`,
        roles: ["super_admin", "admin"],
        email: true,
      });
      await sendEmailSafe({
        to: u.email,
        subject: "We’ve received your request",
        react: createElement(DeletionRequested, { firstName: u.firstName }),
      });
    });
  }
  return {
    ok: true,
    message: "We’ve received your request and emailed you. We’ll delete your account within 30 days.",
  };
}
