import "server-only";
import type { Types } from "mongoose";
import { AuditLog, SecurityEvent, type SecurityEventType } from "@/models/System";
import type { RequestInfo } from "@/lib/security/request";

/** Security event log (logins, failures, password changes …). Never throws — logging must not break sign-in. */
export async function logSecurityEvent(
  type: SecurityEventType,
  req: RequestInfo,
  data: { user?: Types.ObjectId | string | null; email?: string; meta?: Record<string, unknown> } = {},
) {
  try {
    await SecurityEvent.create({
      type,
      user: data.user ?? undefined,
      email: data.email,
      ip: req.ip,
      userAgent: req.userAgent,
      meta: data.meta,
    });
  } catch (err) {
    console.error("security event not recorded", type, err);
  }
}

/** Append-only admin audit trail: who did what, before/after, from where. */
export async function audit(
  actor: { id: string; email: string },
  action: string,
  req: RequestInfo,
  entity?: { type: string; id?: string; label?: string },
  change?: { before?: unknown; after?: unknown },
) {
  await AuditLog.create({
    actor: actor.id,
    actorEmail: actor.email,
    action,
    entity,
    before: change?.before,
    after: change?.after,
    ip: req.ip,
    userAgent: req.userAgent,
  });
}
