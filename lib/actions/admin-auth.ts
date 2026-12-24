"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminIpAllowed } from "@/lib/auth/guards";
import { changePassword, noteDevice, sendSignInCode, staffSignIn, verifySignInCode } from "@/lib/auth/service";
import {
  completeTwoFactor,
  createSession,
  readPendingSession,
  readSession,
  revokeCurrentSession,
} from "@/lib/auth/session";
import { logSecurityEvent } from "@/lib/security/events";
import { clientIp, requestInfo } from "@/lib/security/request";
import { changePasswordSchema, loginSchema, signInCodeSchema } from "@/lib/validation/auth";
import type { ActionResult } from "@/lib/actions/auth";

/**
 * Admin sign-in is a separate flow with its own cookie:
 * password → 6-digit code sent by email → full session (8 h max, 1 h idle).
 */

async function blockedByIp() {
  return !adminIpAllowed(clientIp(await headers()));
}

export async function adminLoginAction(input: unknown): Promise<ActionResult> {
  if (await blockedByIp()) return { ok: false, error: "Admin sign-in isn’t available from this network." };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter your email and password." };
  const req = await requestInfo();
  const r = await staffSignIn(parsed.data.email, parsed.data.password, req, parsed.data.turnstileToken);
  if (!r.ok) return { ok: false, error: r.error, code: r.code };

  // Opens a pending session: valid only for entering the code, expires in 10 minutes.
  const sent = await sendSignInCode(r.user, req, { kind: "admin" });
  if (!sent.ok) {
    await revokeCurrentSession("admin");
    return { ok: false, error: sent.error, code: sent.code };
  }
  redirect("/admin/verify");
}

export async function adminVerifyAction(input: unknown): Promise<ActionResult> {
  const s = await readPendingSession("admin");
  if (!s) redirect("/admin/login");
  const parsed = signInCodeSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message, fields: { code: parsed.error.issues[0].message } };
  const req = await requestInfo();
  const r = await verifySignInCode(s.user, s.id, "admin", parsed.data.code, req);
  if (!r.ok) return { ok: false, error: r.error, code: r.code, fields: r.field ? { [r.field]: r.error } : undefined };

  await completeTwoFactor(s, req);
  await noteDevice(s.user.id, req);
  await logSecurityEvent("login_success", req, { user: s.user.id, email: s.user.email, meta: { kind: "admin" } });
  redirect(s.user.mustChangePassword ? "/admin/change-password" : "/admin");
}

export async function adminResendCodeAction(): Promise<ActionResult> {
  const s = await readPendingSession("admin");
  if (!s) redirect("/admin/login");
  const r = await sendSignInCode(s.user, await requestInfo(), { kind: "admin" });
  return r.ok ? { ok: true, message: r.message } : { ok: false, error: r.error, code: r.code };
}

export async function adminChangePasswordAction(input: unknown): Promise<ActionResult> {
  const s = await readSession("admin");
  if (!s) redirect("/admin/login");
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please check the highlighted fields.", fields };
  }
  const req = await requestInfo();
  const r = await changePassword(s.user.id, parsed.data.currentPassword, parsed.data.password, req);
  if (!r.ok) return { ok: false, error: r.error, code: r.code, fields: r.field ? { [r.field]: r.error } : undefined };
  await createSession(s.user.id, "admin", req, { twoFactorPassed: true }); // rotate
  redirect("/admin?password=changed");
}

export async function adminLogoutAction(): Promise<void> {
  await revokeCurrentSession("admin");
  redirect("/admin/login?signedout=1");
}
