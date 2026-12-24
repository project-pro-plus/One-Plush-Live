"use server";

import { trusted } from "mongoose";
import { z } from "zod";
import { sha256 } from "@/lib/auth/crypto";
import { hashPassword, isBreachedPassword } from "@/lib/auth/password";
import { connectDb } from "@/lib/db/connect";
import { audit, logSecurityEvent } from "@/lib/security/events";
import { rateLimit, retryText } from "@/lib/security/rate-limit";
import { requestInfo } from "@/lib/security/request";
import { passwordSchema } from "@/lib/validation/auth";
import { StaffInvite } from "@/models/System";
import { User } from "@/models/User";

export type InviteResult = { ok: true } | { ok: false; error: string; field?: string };

const input = z
  .strictObject({
    token: z.string().regex(/^[A-Za-z0-9_-]{20,100}$/),
    firstName: z.string().trim().min(1, "Enter your first name").max(60),
    lastName: z.string().trim().min(1, "Enter your last name").max(60),
    password: passwordSchema.pipe(z.string().min(12, "Staff passwords need at least 12 characters")),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don’t match" });

/** Accepting an invitation: the emailed link proves the address, so the account starts verified. */
export async function acceptInviteAction(raw: unknown): Promise<InviteResult> {
  const d = input.safeParse(raw);
  if (!d.success)
    return {
      ok: false,
      error: d.error.issues[0]?.message ?? "Please check the form.",
      field: String(d.error.issues[0]?.path[0] ?? ""),
    };
  const req = await requestInfo();
  const limited = await rateLimit("resetPassword", req.ip);
  if (!limited.ok)
    return { ok: false, error: `Too many attempts. Please try again ${retryText(limited.retryAfterSec)}.` };
  await connectDb();
  const inv = await StaffInvite.findOne({
    tokenHash: sha256(d.data.token),
    acceptedAt: null,
    expiresAt: trusted({ $gt: new Date() }),
  }).lean();
  if (!inv) return { ok: false, error: "This invitation has expired or was already used. Ask for a new one." };
  if (await isBreachedPassword(d.data.password))
    return {
      ok: false,
      field: "password",
      error: "This password has appeared in a data breach elsewhere. Please choose a different one.",
    };
  if (await User.exists({ email: inv.email }))
    return { ok: false, error: "That email already has an account. Ask for an invitation to a different email." };
  const claimed = await StaffInvite.updateOne({ _id: inv._id, acceptedAt: null }, { $set: { acceptedAt: new Date() } });
  if (!claimed.modifiedCount) return { ok: false, error: "This invitation was already used." };
  const u = await User.create({
    role: inv.role,
    firstName: d.data.firstName,
    lastName: d.data.lastName,
    email: inv.email,
    passwordHash: await hashPassword(d.data.password),
    passwordChangedAt: new Date(),
    emailVerified: true,
    emailVerifiedAt: new Date(),
  });
  await logSecurityEvent("registered", req, { user: u._id, email: u.email, meta: { staff: inv.role } });
  await audit({ id: String(u._id), email: u.email }, "staff.invite.accept", req, {
    type: "user",
    id: String(u._id),
    label: inv.role,
  });
  return { ok: true };
}
