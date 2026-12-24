import "server-only";
import { redirect } from "next/navigation";
import { can, type Permission } from "@/lib/auth/rbac";
import { readSession, type ActiveSession } from "@/lib/auth/session";
import { clientIp } from "@/lib/security/request";
import { HttpError } from "@/lib/security/http";
import { headers } from "next/headers";
import { ADMIN_IP_ALLOWLIST } from "@/lib/config/app";

/**
 * Data-access-layer guards. The proxy only does a fast cookie-presence check;
 * these are the real checks and run in EVERY page, server action and API route.
 */

export type StaffActor = { id: string; email: string; role: string; sessionId: string };

/** ADMIN_IP_ALLOWLIST in lib/config/app.ts. Empty = allow all. */
export function adminIpAllowed(ip: string): boolean {
  return ADMIN_IP_ALLOWLIST.length === 0 || ADMIN_IP_ALLOWLIST.includes(ip);
}

function isFullAdmin(s: ActiveSession | null): s is ActiveSession {
  return !!s && s.user.role !== "customer";
}

/** For admin pages: redirects to sign-in / 2FA / password change as needed. */
export async function requireAdminPage(permission: Permission = "dashboard:view"): Promise<ActiveSession> {
  if (!adminIpAllowed(clientIp(await headers()))) redirect("/");
  const s = await readSession("admin");
  if (!s) redirect("/admin/login");
  if (!isFullAdmin(s)) redirect("/admin/login");
  if (s.user.mustChangePassword) redirect("/admin/change-password");
  if (!can(s.user.role, permission)) redirect("/admin?denied=1");
  return s;
}

/** For admin server actions and API routes: throws 401/403 instead of redirecting. */
export async function requireStaff(permission: Permission): Promise<StaffActor> {
  if (!adminIpAllowed(clientIp(await headers()))) throw new HttpError(403, "Not allowed from this network.");
  const s = await readSession("admin");
  if (!isFullAdmin(s)) throw new HttpError(401, "Please sign in to the admin.");
  if (s.user.mustChangePassword) throw new HttpError(403, "Please change your password first.");
  if (!can(s.user.role, permission)) throw new HttpError(403, "Your role doesn’t allow this.");
  return { id: s.user.id, email: s.user.email, role: s.user.role, sessionId: s.id };
}

/** For customer account pages. */
export async function requireCustomerPage(next = "/account"): Promise<ActiveSession> {
  const s = await readSession("customer");
  if (!s) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  return s;
}

/** For customer server actions. */
export async function requireCustomer(): Promise<ActiveSession> {
  const s = await readSession("customer");
  if (!s) throw new HttpError(401, "Please sign in.");
  return s;
}
