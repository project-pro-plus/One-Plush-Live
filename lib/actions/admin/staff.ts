"use server";

import { after } from "next/server";
import { createElement } from "react";
import { trusted } from "mongoose";
import { z } from "zod";
import { StaffInvitation } from "@/emails/staff";
import { SITE_URL } from "@/emails/layout";
import { fail, guarded, parse } from "@/lib/admin/action";
import { objectId } from "@/lib/admin/fields";
import type { AdminResult } from "@/lib/admin/types";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import { revokeAllSessions } from "@/lib/auth/session";
import { sendEmailSafe } from "@/lib/email/send";
import { emailSchema } from "@/lib/validation/auth";
import { StaffInvite } from "@/models/System";
import { STAFF_ROLES, User } from "@/models/User";

const INVITE_HOURS = 72;
const role = z.enum(STAFF_ROLES);

/** At least one active Super Admin must always remain. */
async function lastSuperAdmin(id: string) {
  const others = await User.countDocuments({ role: "super_admin", status: "active", _id: trusted({ $ne: id }) });
  return others === 0;
}

export async function inviteStaffAction(input: unknown): Promise<AdminResult> {
  return guarded("staff:manage", async ({ actor, log }) => {
    const d = parse(z.strictObject({ email: emailSchema, role }), input);
    if (await User.exists({ email: d.email }))
      return fail("That email already has an account. Use a different email for the staff account.", {
        email: "Already has an account",
      });
    const token = randomToken();
    await StaffInvite.deleteMany({ email: d.email, acceptedAt: null });
    await StaffInvite.create({
      email: d.email,
      role: d.role,
      tokenHash: sha256(token),
      invitedBy: actor.id,
      expiresAt: new Date(Date.now() + INVITE_HOURS * 3600_000),
    });
    after(() =>
      sendEmailSafe({
        to: d.email,
        subject: "You’re invited to the ONE PLUSH admin",
        react: createElement(StaffInvitation, {
          role: ROLE_LABELS[d.role],
          inviter: actor.email,
          url: `${SITE_URL}/admin/invite?token=${token}`,
        }),
      }),
    );
    await log("staff.invite", { type: "user", label: `${d.email} as ${ROLE_LABELS[d.role]}` });
    return { ok: true, message: `Invitation sent to ${d.email}. The link works for ${INVITE_HOURS} hours.` };
  });
}

export async function revokeInviteAction(id: string): Promise<AdminResult> {
  return guarded("staff:manage", async ({ log }) => {
    parse(objectId, id);
    const inv = await StaffInvite.findOneAndDelete({ _id: id, acceptedAt: null }).lean();
    if (!inv) return fail("That invitation was already used or removed.");
    await log("staff.invite.revoke", { type: "user", label: inv.email });
    return { ok: true, message: "Invitation cancelled." };
  });
}

export async function changeStaffRoleAction(id: string, next: unknown): Promise<AdminResult> {
  return guarded("staff:manage", async ({ actor, log }) => {
    parse(objectId, id);
    const r = parse(role, next);
    if (id === actor.id) return fail("You can’t change your own role.");
    const u = await User.findOne({ _id: id, role: trusted({ $in: STAFF_ROLES }) });
    if (!u) return fail("That staff member no longer exists.");
    if (u.role === "super_admin" && r !== "super_admin" && (await lastSuperAdmin(id)))
      return fail("Keep at least one Super Admin.");
    const before = u.role;
    u.role = r;
    await u.save();
    await revokeAllSessions(u._id); // new permissions take effect at their next sign-in
    await log("staff.role", { type: "user", id, label: u.email }, { before: { role: before }, after: { role: r } });
    return {
      ok: true,
      message: `${u.firstName} is now ${ROLE_LABELS[r]}. They’ve been signed out to pick up the change.`,
    };
  });
}

export async function setStaffActiveAction(id: string, active: unknown): Promise<AdminResult> {
  return guarded("staff:manage", async ({ actor, log }) => {
    parse(objectId, id);
    const on = parse(z.boolean(), active);
    if (id === actor.id) return fail("You can’t switch off your own account.");
    const u = await User.findOne({ _id: id, role: trusted({ $in: STAFF_ROLES }) });
    if (!u) return fail("That staff member no longer exists.");
    if (!on && u.role === "super_admin" && (await lastSuperAdmin(id))) return fail("Keep at least one Super Admin.");
    u.status = on ? "active" : "blocked";
    await u.save();
    if (!on) await revokeAllSessions(u._id);
    await log(on ? "staff.activate" : "staff.deactivate", { type: "user", id, label: u.email });
    return { ok: true, message: on ? "Account switched on." : "Account switched off and signed out." };
  });
}
