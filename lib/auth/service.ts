import "server-only";
import { randomInt } from "node:crypto";
import { trusted } from "mongoose";
import { after } from "next/server";
import { createElement } from "react";
import {
  AccountLocked,
  AlreadyRegistered,
  NewDeviceLogin,
  NewsletterConfirm,
  PasswordChanged,
  PasswordReset,
  SignInCode,
  VerifyEmail,
  Welcome,
} from "@/emails/auth";
import { SITE_URL } from "@/emails/layout";
import { deriveToken, randomToken, safeEqual, sha256 } from "@/lib/auth/crypto";
import { hashPassword, isBreachedPassword, verifyPassword } from "@/lib/auth/password";
import { isStaffRole } from "@/lib/auth/rbac";
import { createSession, deviceId, revokeAllSessions, type SessionKind } from "@/lib/auth/session";
import { connectDb } from "@/lib/db/connect";
import { formatWhen, sendEmail, sendEmailSafe } from "@/lib/email/send";
import { logSecurityEvent } from "@/lib/security/events";
import { rateLimit, retryText, type LimitName } from "@/lib/security/rate-limit";
import type { RequestInfo } from "@/lib/security/request";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { Newsletter } from "@/models/Commerce";
import { Order } from "@/models/Order";
import { Session } from "@/models/Session";
import { User } from "@/models/User";

/**
 * Account security logic (Section 9). Server actions are thin wrappers around
 * these functions: validate input → call → set cookies / redirect.
 */

export type AuthFailure = {
  ok: false;
  error: string;
  code?: "invalid" | "locked" | "unverified" | "rate" | "bot" | "breached" | "expired";
  field?: string;
};
export type AuthResult<T = object> = ({ ok: true; message?: string } & T) | AuthFailure;

const VERIFY_TTL = 24 * 3600_000;
const RESET_TTL = 30 * 60_000;
const NEWSLETTER_TTL = 48 * 3600_000;
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;
const RESEND_COOLDOWN = 60_000;
const CODE_MINUTES = 10; // the pending session lasts equally long
const CODE_TRIES = 5;

const GENERIC_REGISTER =
  "Thank you. If this email can be used, we’ve sent a link to confirm it — please check your inbox (and spam folder). The link expires in 24 hours.";
const GENERIC_RESET =
  "If an account exists for that email, we’ve sent a link to reset your password. It expires in 30 minutes.";
const GENERIC_RESEND = "If that account is waiting for confirmation, we’ve sent a new link. Please check your inbox.";
const INVALID_LOGIN = "That email and password don’t match. Please try again.";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Applies one or more rate limits; returns an error result if any is exceeded. */
async function limited(checks: [LimitName, string][]): Promise<AuthFailure | null> {
  for (const [name, key] of checks) {
    const r = await rateLimit(name, key);
    if (!r.ok)
      return { ok: false, code: "rate", error: `Too many attempts. Please try again ${retryText(r.retryAfterSec)}.` };
  }
  return null;
}

async function humanCheck(token: string | undefined, req: RequestInfo): Promise<AuthFailure | null> {
  return (await verifyTurnstile(token, req.ip))
    ? null
    : { ok: false, code: "bot", error: "Please complete the security check and try again." };
}

/** Sends an email after the response is sent, so timing never reveals whether an account exists. */
function sendLater(...args: Parameters<typeof sendEmailSafe>) {
  after(() => sendEmailSafe(...args));
}

/* ───────────────────────────── Registration & verification ───────────────────────────── */

export async function registerUser(
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    password: string;
    newsletter: boolean;
    turnstileToken?: string;
  },
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked = (await limited([["register", req.ip]])) ?? (await humanCheck(input.turnstileToken, req));
  if (blocked) return blocked;
  if (await isBreachedPassword(input.password)) {
    return {
      ok: false,
      code: "breached",
      field: "password",
      error: "This password has appeared in a data breach elsewhere. Please choose a different one.",
    };
  }

  // Hash first, on every path, so response time is the same whether or not the email exists.
  const passwordHash = await hashPassword(input.password);
  await connectDb();
  const existing = await User.findOne({ email: input.email }).select("+lastVerificationSentAt");

  if (existing) {
    if (!existing.emailVerified) {
      if (
        !existing.lastVerificationSentAt ||
        Date.now() - existing.lastVerificationSentAt.getTime() > RESEND_COOLDOWN
      ) {
        const token = randomToken();
        existing.set({
          verifyTokenHash: sha256(token),
          verifyTokenExp: new Date(Date.now() + VERIFY_TTL),
          lastVerificationSentAt: new Date(),
        });
        await existing.save();
        sendLater({
          to: existing.email,
          subject: "Confirm your email — ONE PLUSH",
          react: createElement(VerifyEmail, {
            firstName: existing.firstName,
            url: `${SITE_URL}/verify-email?token=${token}`,
          }),
        });
      }
    } else {
      sendLater({
        to: existing.email,
        subject: "You already have a ONE PLUSH account",
        react: createElement(AlreadyRegistered, { firstName: existing.firstName }),
      });
    }
    return { ok: true, message: GENERIC_REGISTER };
  }

  const token = randomToken();
  const user = await User.create({
    role: "customer",
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    passwordHash,
    passwordChangedAt: new Date(),
    emailVerified: false,
    verifyTokenHash: sha256(token),
    verifyTokenExp: new Date(Date.now() + VERIFY_TTL),
    lastVerificationSentAt: new Date(),
    marketingOptIn: input.newsletter,
  });
  await logSecurityEvent("registered", req, { user: user._id, email: user.email });
  sendLater({
    to: user.email,
    subject: "Confirm your email — ONE PLUSH",
    react: createElement(VerifyEmail, { firstName: user.firstName, url: `${SITE_URL}/verify-email?token=${token}` }),
  });
  return { ok: true, message: GENERIC_REGISTER };
}

export async function verifyEmailToken(token: string, req: RequestInfo): Promise<AuthResult> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token))
    return { ok: false, code: "expired", error: "This link is invalid or has expired." };
  await connectDb();
  // Single use: the hash is removed in the same atomic update that verifies the account.
  const user = await User.findOneAndUpdate(
    { verifyTokenHash: sha256(token), verifyTokenExp: trusted({ $gt: new Date() }) },
    { $set: { emailVerified: true, emailVerifiedAt: new Date() }, $unset: { verifyTokenHash: 1, verifyTokenExp: 1 } },
    { returnDocument: "after" },
  );
  if (!user)
    return { ok: false, code: "expired", error: "This link is invalid or has expired. Sign in to get a new one." };

  await logSecurityEvent("email_verified", req, { user: user._id, email: user.email });
  // Orders placed as a guest with this address now belong to the account: the owner has
  // just proved they control the inbox.
  await Order.updateMany({ user: null, "customer.email": user.email }, { $set: { user: user._id } });
  if (user.marketingOptIn) {
    await Newsletter.updateOne(
      { email: user.email },
      { $set: { status: "subscribed", user: user._id, confirmedAt: new Date(), source: "register" } },
      { upsert: true },
    );
  }
  sendLater({
    to: user.email,
    subject: "Welcome to ONE PLUSH",
    react: createElement(Welcome, { firstName: user.firstName }),
    from: "hello",
  });
  return { ok: true, message: "Your email is confirmed. You can sign in now." };
}

export async function resendVerification(
  email: string,
  turnstileToken: string | undefined,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked =
    (await limited([
      ["resendVerification", req.ip],
      ["resendVerification", sha256(email)],
    ])) ?? (await humanCheck(turnstileToken, req));
  if (blocked) return blocked;
  await connectDb();
  const user = await User.findOne({ email, emailVerified: false, status: "active" }).select("+lastVerificationSentAt");
  if (user && (!user.lastVerificationSentAt || Date.now() - user.lastVerificationSentAt.getTime() > RESEND_COOLDOWN)) {
    const token = randomToken();
    user.set({
      verifyTokenHash: sha256(token),
      verifyTokenExp: new Date(Date.now() + VERIFY_TTL),
      lastVerificationSentAt: new Date(),
    });
    await user.save();
    sendLater({
      to: user.email,
      subject: "Confirm your email — ONE PLUSH",
      react: createElement(VerifyEmail, { firstName: user.firstName, url: `${SITE_URL}/verify-email?token=${token}` }),
    });
  }
  return { ok: true, message: GENERIC_RESEND };
}

/* ───────────────────────────── Sign-in ───────────────────────────── */

export type SignedInUser = {
  id: string;
  email: string;
  firstName: string;
  role: string;
  mustChangePassword: boolean;
};

/**
 * Password check with lockout: 5 wrong passwords → locked 15 minutes + email.
 * Each failure adds a growing delay. Unverified accounts can't sign in (told
 * only after the correct password, so this reveals nothing to a guesser).
 */
export async function passwordSignIn(
  email: string,
  password: string,
  req: RequestInfo,
  turnstileToken?: string,
): Promise<AuthResult<{ user: SignedInUser }>> {
  const blocked =
    (await limited([
      ["login", req.ip],
      ["loginEmail", sha256(email)],
    ])) ?? (await humanCheck(turnstileToken, req));
  if (blocked) return blocked;

  await connectDb();
  const user = await User.findOne({ email }).select("+passwordHash +failedLogins +lockUntil");

  if (user?.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const mins = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60_000);
    return {
      ok: false,
      code: "locked",
      error: `For your security, sign-in is paused for ${mins} minute${mins === 1 ? "" : "s"} after several wrong passwords. You can reset your password now.`,
    };
  }

  const valid = await verifyPassword(user?.passwordHash, password);
  if (!user || !valid || user.status !== "active") {
    if (user) {
      const failed = (user.failedLogins ?? 0) + 1;
      if (failed >= LOCK_AFTER) {
        user.set({ failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) });
        await user.save();
        await logSecurityEvent("account_locked", req, { user: user._id, email });
        sendLater({
          to: user.email,
          subject: "Your ONE PLUSH account is temporarily locked",
          react: createElement(AccountLocked, {
            firstName: user.firstName,
            minutes: LOCK_MINUTES,
            device: req.device,
            ip: req.ip,
            when: formatWhen(),
          }),
        });
      } else {
        user.set({ failedLogins: failed });
        await user.save();
      }
      await sleep(Math.min(2000, 250 * failed)); // progressive delay
    }
    await logSecurityEvent("login_failed", req, { user: user?._id, email });
    return { ok: false, code: "invalid", error: INVALID_LOGIN };
  }

  if (!user.emailVerified) {
    await logSecurityEvent("login_blocked_unverified", req, { user: user._id, email });
    return {
      ok: false,
      code: "unverified",
      error: "Please confirm your email first. We can send you a new confirmation link.",
    };
  }

  user.set({ failedLogins: 0, lockUntil: undefined, lastLoginAt: new Date() });
  await user.save();
  return {
    ok: true,
    user: {
      id: String(user._id),
      email: user.email,
      firstName: user.firstName,
      role: user.role,
      mustChangePassword: !!user.mustChangePassword,
    },
  };
}

/** Records the device; emails the user when an account is used from a device it hasn't seen (not on the very first sign-in). */
export async function noteDevice(userId: string, req: RequestInfo) {
  const h = sha256(`device:${await deviceId()}`);
  const user = await User.findById(userId).select("+knownDevices email firstName");
  if (!user) return;
  const known = user.knownDevices ?? [];
  if (known.includes(h)) return;
  if (known.length > 0) {
    await logSecurityEvent("new_device", req, { user: user._id, email: user.email });
    sendLater({
      to: user.email,
      subject: "New sign-in to your ONE PLUSH account",
      react: createElement(NewDeviceLogin, {
        firstName: user.firstName,
        device: req.device,
        ip: req.ip,
        when: formatWhen(),
      }),
    });
  }
  user.set({ knownDevices: [...known, h].slice(-20) });
  await user.save();
}

/** Staff-only gate for the admin sign-in (customers get the same "wrong password" answer). */
export async function staffSignIn(email: string, password: string, req: RequestInfo, turnstileToken?: string) {
  const r = await passwordSignIn(email, password, req, turnstileToken);
  if (!r.ok) return r;
  if (!isStaffRole(r.user.role)) {
    await logSecurityEvent("admin_login_denied", req, { user: r.user.id, email });
    return { ok: false as const, code: "invalid" as const, error: INVALID_LOGIN };
  }
  return r;
}

/* ───────────────────────────── Password reset & change ───────────────────────────── */

export async function requestPasswordReset(
  email: string,
  turnstileToken: string | undefined,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked =
    (await limited([
      ["forgotPassword", req.ip],
      ["forgotPassword", sha256(email)],
    ])) ?? (await humanCheck(turnstileToken, req));
  if (blocked) return blocked;
  await connectDb();
  const user = await User.findOne({ email, status: "active" });
  if (user) {
    const token = randomToken();
    user.set({ resetTokenHash: sha256(token), resetTokenExp: new Date(Date.now() + RESET_TTL) });
    await user.save();
    await logSecurityEvent("password_reset_requested", req, { user: user._id, email });
    sendLater({
      to: user.email,
      subject: "Reset your ONE PLUSH password",
      react: createElement(PasswordReset, {
        firstName: user.firstName,
        url: `${SITE_URL}/account/reset-password?token=${token}`,
      }),
    });
  }
  return { ok: true, message: GENERIC_RESET };
}

async function finishPasswordChange(
  user: InstanceType<typeof User>,
  newPassword: string,
  req: RequestInfo,
  extra: Record<string, unknown> = {},
) {
  user.set({
    passwordHash: await hashPassword(newPassword),
    passwordChangedAt: new Date(),
    failedLogins: 0,
    lockUntil: undefined,
    mustChangePassword: false,
    ...extra,
  });
  await user.save();
  await revokeAllSessions(user._id); // every device signs in again with the new password
  await logSecurityEvent("password_changed", req, { user: user._id, email: user.email });
  sendLater({
    to: user.email,
    subject: "Your ONE PLUSH password was changed",
    react: createElement(PasswordChanged, {
      firstName: user.firstName,
      device: req.device,
      ip: req.ip,
      when: formatWhen(),
    }),
  });
}

export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked = await limited([["resetPassword", req.ip]]);
  if (blocked) return blocked;
  await connectDb();
  const user = await User.findOne({
    resetTokenHash: sha256(token),
    resetTokenExp: trusted({ $gt: new Date() }),
    status: "active",
  });
  if (!user)
    return {
      ok: false,
      code: "expired",
      error: "This reset link is invalid or has expired. Please request a new one.",
    };
  if (await isBreachedPassword(newPassword)) {
    return {
      ok: false,
      code: "breached",
      field: "password",
      error: "This password has appeared in a data breach elsewhere. Please choose a different one.",
    };
  }
  // Resetting by email also proves the address, so it counts as verification.
  await finishPasswordChange(user, newPassword, req, {
    resetTokenHash: undefined,
    resetTokenExp: undefined,
    emailVerified: true,
    emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
  });
  return { ok: true, message: "Your password has been changed. Please sign in." };
}

export async function changePassword(
  userId: string,
  current: string,
  next: string,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked = await limited([["changePassword", userId]]);
  if (blocked) return blocked;
  await connectDb();
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || !(await verifyPassword(user.passwordHash, current))) {
    return { ok: false, code: "invalid", field: "currentPassword", error: "Your current password isn’t correct." };
  }
  if (await isBreachedPassword(next)) {
    return {
      ok: false,
      code: "breached",
      field: "password",
      error: "This password has appeared in a data breach elsewhere. Please choose a different one.",
    };
  }
  await finishPasswordChange(user, next, req);
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

/* ───────────────────────────── Two-step sign-in (code by email) ───────────────────────────── */

const codeHash = (sessionId: string, code: string) => deriveToken("sign-in-code", `${sessionId}:${code}`);

/**
 * After the correct password: opens a pending session and emails its 6-digit code.
 * Also used for "send a new code" — the new session replaces the old one, so only the
 * latest code works, and only in the browser that entered the password.
 */
export async function sendSignInCode(
  user: { id: string; email: string; firstName: string },
  req: RequestInfo,
  opts: { kind: SessionKind; remember?: boolean },
): Promise<AuthResult<{ sessionId: string }>> {
  const blocked = await limited([["twoFactorSend", user.id]]);
  if (blocked) return blocked;
  const sessionId = await createSession(user.id, opts.kind, req, { remember: opts.remember, twoFactorPassed: false });
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await Session.updateOne(
    { _id: sessionId },
    { codeHash: codeHash(sessionId, code), codeExp: new Date(Date.now() + CODE_MINUTES * 60_000), codeTries: 0 },
  );
  try {
    // Sent before answering (not "later"): without this email nobody can sign in, so a failure must be shown.
    await sendEmail({
      to: user.email,
      subject: "Your ONE PLUSH sign-in code",
      react: createElement(SignInCode, {
        firstName: user.firstName,
        code,
        minutes: CODE_MINUTES,
        staff: opts.kind === "admin",
        device: req.device,
        ip: req.ip,
        when: formatWhen(),
      }),
    });
  } catch (err) {
    console.error("sign-in code email failed", err);
    return { ok: false, error: "We couldn’t email your code just now. Please try again in a moment." };
  }
  await logSecurityEvent("2fa_code_sent", req, { user: user.id, email: user.email });
  return { ok: true, sessionId, message: "We’ve sent a new code. Only the latest one works." };
}

/** Checks an emailed code: single use, 10 minutes, 5 guesses, tied to the pending session it was sent for. */
export async function verifySignInCode(
  user: { id: string; email: string },
  sessionId: string,
  kind: SessionKind,
  code: string,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked = await limited([["twoFactor", user.id]]);
  if (blocked) return blocked;
  await connectDb();
  // Counting the guess first means parallel requests can't squeeze in extra ones.
  const session = await Session.findOneAndUpdate(
    {
      _id: sessionId,
      user: user.id,
      kind,
      revokedAt: null,
      codeExp: trusted({ $gt: new Date() }),
      codeTries: trusted({ $lt: CODE_TRIES }),
    },
    { $inc: { codeTries: 1 } },
    { returnDocument: "after" },
  ).select("+codeHash");
  if (!session?.codeHash) {
    const error = "This code has expired or was tried too many times. Send a new one below.";
    return { ok: false, code: "expired", field: "code", error };
  }
  const hash = codeHash(sessionId, code);
  if (safeEqual(session.codeHash, hash)) {
    const used = await Session.updateOne(
      { _id: session._id, codeHash: hash },
      { $unset: { codeHash: 1, codeExp: 1, codeTries: 1 } },
    );
    if (used.modifiedCount === 1) return { ok: true };
  }
  await logSecurityEvent("2fa_failed", req, { user: user.id, email: user.email });
  return { ok: false, code: "invalid", field: "code", error: "That code isn’t right. Check the latest email from us." };
}

/* ───────────────────────────── Newsletter (double opt-in) ───────────────────────────── */

export async function subscribeNewsletter(
  email: string,
  source: string,
  turnstileToken: string | undefined,
  req: RequestInfo,
): Promise<AuthResult> {
  const blocked =
    (await limited([
      ["newsletter", req.ip],
      ["newsletter", sha256(email)],
    ])) ?? (await humanCheck(turnstileToken, req));
  if (blocked) return blocked;
  await connectDb();
  const existing = await Newsletter.findOne({ email });
  if (existing?.status !== "subscribed") {
    const token = randomToken();
    await Newsletter.updateOne(
      { email },
      {
        $set: { status: "pending", tokenHash: sha256(token), tokenExp: new Date(Date.now() + NEWSLETTER_TTL), source },
      },
      { upsert: true },
    );
    sendLater({
      to: email,
      subject: "Confirm your subscription — The One Plush Circle",
      react: createElement(NewsletterConfirm, { url: `${SITE_URL}/newsletter/confirm?token=${token}` }),
      from: "hello",
    });
  }
  return { ok: true, message: "Almost there — please check your inbox and confirm your subscription." };
}

export async function confirmNewsletter(token: string): Promise<AuthResult> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token))
    return { ok: false, code: "expired", error: "This link is invalid or has expired." };
  await connectDb();
  const res = await Newsletter.updateOne(
    { tokenHash: sha256(token), tokenExp: trusted({ $gt: new Date() }) },
    { $set: { status: "subscribed", confirmedAt: new Date() }, $unset: { tokenHash: 1, tokenExp: 1 } },
  );
  return res.modifiedCount === 1
    ? { ok: true, message: "You’re in. Welcome to The One Plush Circle." }
    : { ok: false, code: "expired", error: "This link is invalid or has expired. Please subscribe again." };
}
