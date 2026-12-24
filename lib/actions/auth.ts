"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCustomer } from "@/lib/auth/guards";
import {
  changePassword,
  confirmNewsletter,
  noteDevice,
  passwordSignIn,
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPasswordWithToken,
  sendSignInCode,
  verifyEmailToken,
  verifySignInCode,
  type AuthFailure,
} from "@/lib/auth/service";
import {
  completeTwoFactor,
  createSession,
  readPendingSession,
  readSession,
  revokeAllSessions,
  revokeCurrentSession,
  revokeOwnSession,
} from "@/lib/auth/session";
import { adoptGuestCart } from "@/lib/cart/session";
import { logSecurityEvent } from "@/lib/security/events";
import { requestInfo } from "@/lib/security/request";
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  safeNextPath,
  signInCodeSchema,
} from "@/lib/validation/auth";

/** What every auth action returns to its form. */
export type ActionResult = {
  ok: boolean;
  message?: string;
  error?: string;
  code?: AuthFailure["code"];
  /** Field-level errors for the form, keyed by field name. */
  fields?: Record<string, string>;
};

function invalid(error: z.ZodError): ActionResult {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fields[key] ??= issue.message;
  }
  return { ok: false, error: "Please check the highlighted fields.", fields };
}

function fail(r: AuthFailure): ActionResult {
  return { ok: false, error: r.error, code: r.code, fields: r.field ? { [r.field]: r.error } : undefined };
}

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const r = await registerUser(parsed.data, await requestInfo());
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const req = await requestInfo();
  const r = await passwordSignIn(parsed.data.email, parsed.data.password, req, parsed.data.turnstileToken);
  if (!r.ok) return fail(r);

  const sent = await sendSignInCode(r.user, req, { kind: "customer", remember: parsed.data.remember });
  if (!sent.ok) {
    await revokeCurrentSession("customer");
    return fail(sent);
  }
  redirect(`/account/verify?next=${encodeURIComponent(safeNextPath(parsed.data.next, "/account"))}`);
}

/** Second step: the code from the email. Only now is the customer signed in. */
export async function verifyCodeAction(input: unknown): Promise<ActionResult> {
  const s = await readPendingSession("customer");
  if (!s) redirect("/account/login");
  const parsed = signInCodeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const req = await requestInfo();
  const r = await verifySignInCode(s.user, s.id, "customer", parsed.data.code, req);
  if (!r.ok) return fail(r);

  await completeTwoFactor(s, req);
  await noteDevice(s.user.id, req);
  await adoptGuestCart(s.user.id);
  await logSecurityEvent("login_success", req, { user: s.user.id, email: s.user.email, meta: { kind: "customer" } });
  redirect(safeNextPath(parsed.data.next, "/account"));
}

export async function resendCodeAction(): Promise<ActionResult> {
  const s = await readPendingSession("customer");
  if (!s) redirect("/account/login");
  const r = await sendSignInCode(s.user, await requestInfo(), { kind: "customer", remember: s.remember });
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

export async function resendVerificationAction(input: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const r = await resendVerification(parsed.data.email, parsed.data.turnstileToken, await requestInfo());
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

export async function verifyEmailAction(token: unknown): Promise<ActionResult> {
  const r = await verifyEmailToken(typeof token === "string" ? token : "", await requestInfo());
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const r = await requestPasswordReset(parsed.data.email, parsed.data.turnstileToken, await requestInfo());
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const r = await resetPasswordWithToken(parsed.data.token, parsed.data.password, await requestInfo());
  if (!r.ok) return fail(r);
  await revokeCurrentSession("customer");
  redirect("/account/login?reset=1");
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const session = await requireCustomer();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const req = await requestInfo();
  const r = await changePassword(session.user.id, parsed.data.currentPassword, parsed.data.password, req);
  if (!r.ok) return fail(r);
  // All sessions were revoked; give this browser a fresh one (rotation).
  await createSession(session.user.id, "customer", req, { remember: session.remember, twoFactorPassed: true });
  return { ok: true, message: r.message };
}

export async function logoutAction(): Promise<void> {
  await revokeCurrentSession("customer");
  redirect("/account/login?signedout=1");
}

export async function logoutEverywhereAction(): Promise<void> {
  const session = await readSession("customer");
  if (session) {
    await revokeAllSessions(session.user.id);
    await logSecurityEvent("logout_all", await requestInfo(), { user: session.user.id, email: session.user.email });
  }
  await revokeCurrentSession("customer");
  redirect("/account/login?signedout=all");
}

export async function revokeSessionAction(sessionId: unknown): Promise<ActionResult> {
  const session = await requireCustomer();
  const id = z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .safeParse(sessionId);
  if (!id.success) return { ok: false, error: "Unknown session." };
  if (id.data === session.id) return { ok: false, error: "Use “Sign out” to end this session." };
  await revokeOwnSession(session.user.id, id.data);
  return { ok: true, message: "That device has been signed out." };
}

export async function confirmNewsletterAction(token: unknown): Promise<ActionResult> {
  const r = await confirmNewsletter(typeof token === "string" ? token : "");
  return r.ok ? { ok: true, message: r.message } : fail(r);
}
