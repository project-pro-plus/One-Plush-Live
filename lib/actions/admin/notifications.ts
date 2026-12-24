"use server";

import { trusted, Types } from "mongoose";
import { guarded } from "@/lib/admin/action";
import type { AdminResult } from "@/lib/admin/types";
import type { StaffRole } from "@/lib/auth/rbac";
import { Notification } from "@/models/System";

/** Marks every notification this staff member can see as read (for them only). */
export async function markAllReadAction(): Promise<AdminResult> {
  return guarded("dashboard:view", async ({ actor }) => {
    const me = new Types.ObjectId(actor.id);
    await Notification.updateMany(
      { readBy: trusted({ $ne: me }), $or: [{ roles: trusted({ $size: 0 }) }, { roles: actor.role as StaffRole }] },
      { $addToSet: { readBy: me } },
    );
    return { ok: true, message: "All caught up." };
  });
}
