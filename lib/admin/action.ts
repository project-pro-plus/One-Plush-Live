import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { requireStaff, type StaffActor } from "@/lib/auth/guards";
import type { Permission } from "@/lib/auth/rbac";
import { connectDb } from "@/lib/db/connect";
import { audit } from "@/lib/security/events";
import { HttpError } from "@/lib/security/http";
import { requestInfo, type RequestInfo } from "@/lib/security/request";
import type { AdminResult } from "@/lib/admin/types";

/** A problem with what was typed: shown next to the field. */
export class FieldError extends Error {
  constructor(readonly fields: Record<string, string>) {
    super("Please check the highlighted fields.");
  }
}

export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const fields: Record<string, string> = {};
  for (const i of r.error.issues) fields[i.path.join(".") || "form"] ??= i.message;
  throw new FieldError(fields);
}

export type Ctx = {
  actor: StaffActor;
  req: RequestInfo;
  log: (action: string, entity?: Entity, change?: Change) => Promise<void>;
};
type Entity = { type: string; id?: string; label?: string };
type Change = { before?: unknown; after?: unknown };

/**
 * Every admin change goes through here: the staff member and their permission are
 * checked on the server, and problems come back as messages, never as stack traces.
 */
export async function guarded<T = undefined>(
  permission: Permission,
  fn: (ctx: Ctx) => Promise<AdminResult<T>>,
): Promise<AdminResult<T>> {
  try {
    const actor = await requireStaff(permission);
    const req = await requestInfo();
    await connectDb();
    return await fn({ actor, req, log: (a, e, c) => audit(actor, a, req, e, c) });
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof FieldError) return { ok: false, error: err.message, fields: err.fields };
    if (err instanceof HttpError) return { ok: false, error: err.message };
    const e = err as { code?: number; keyValue?: Record<string, unknown>; name?: string; message?: string };
    if (e.code === 11000) {
      const key = Object.keys(e.keyValue ?? {})[0] ?? "value";
      return { ok: false, error: `That ${key.split(".").pop()} is already used. Please choose another.` };
    }
    if (e.name === "ValidationError") return { ok: false, error: e.message ?? "Please check the form." };
    console.error(err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Plain copy for the audit log (no Mongoose internals, no huge HTML). */
export function snapshot(doc: unknown): unknown {
  return JSON.parse(
    JSON.stringify(doc ?? null, (k, v) => (typeof v === "string" && v.length > 500 ? `${v.slice(0, 500)}…` : v)),
  );
}

/** `{a: 1, b: undefined}` → `{$set: {a: 1}, $unset: {b: 1}}`: a cleared field is removed, not left behind. */
export function setOrUnset(values: Record<string, unknown>) {
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, 1> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) $unset[k] = 1;
    else $set[k] = v;
  }
  return Object.keys($unset).length ? { $set, $unset } : { $set };
}

/** A failed result that points at one field. */
export const fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields });
