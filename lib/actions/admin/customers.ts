"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { fail, guarded, parse } from "@/lib/admin/action";
import { objectId, text } from "@/lib/admin/fields";
import type { AdminResult } from "@/lib/admin/types";
import { revokeAllSessions } from "@/lib/auth/session";
import { TAGS } from "@/lib/catalog/tags";
import { recountRating } from "@/lib/reviews/service";
import { Cart, Newsletter, Review, StockAlert } from "@/models/Commerce";
import { User } from "@/models/User";

const customer = async (id: string) => {
  parse(objectId, id);
  const u = await User.findOne({ _id: id, role: "customer" });
  if (!u) throw Object.assign(new Error("gone"), { gone: true });
  return u;
};

export async function saveCustomerNotesAction(id: string, notes: unknown): Promise<AdminResult> {
  return guarded("customers:edit", async ({ log }) => {
    const body = parse(text(2000), notes);
    const u = await customer(id).catch(() => null);
    if (!u) return fail("That customer no longer exists.");
    u.staffNotes = body || undefined;
    await u.save();
    await log("customer.notes", { type: "user", id, label: u.email });
    return { ok: true, message: "Notes saved." };
  });
}

/** Blocking signs them out everywhere and stops new sign-ins. Orders are not affected. */
export async function setCustomerBlockedAction(id: string, blocked: unknown): Promise<AdminResult> {
  return guarded("customers:edit", async ({ log }) => {
    const b = parse(z.boolean(), blocked);
    const u = await customer(id).catch(() => null);
    if (!u || u.status === "deleted") return fail("That customer no longer exists.");
    u.status = b ? "blocked" : "active";
    await u.save();
    if (b) await revokeAllSessions(u._id);
    await log(b ? "customer.block" : "customer.unblock", { type: "user", id, label: u.email });
    return { ok: true, message: b ? "Blocked and signed out." : "Unblocked." };
  });
}

/**
 * Carries out a deletion: personal details, addresses, wishlist, bag, alerts, newsletter
 * and reviews are removed. Orders stay (tax records) with the details given at checkout.
 */
export async function deleteCustomerAction(id: string, confirmEmail: unknown): Promise<AdminResult> {
  return guarded("customers:edit", async ({ log }) => {
    const typed = parse(z.string().trim().toLowerCase().max(254), confirmEmail);
    const u = await customer(id).catch(() => null);
    if (!u || u.status === "deleted") return fail("That customer no longer exists.");
    if (typed !== u.email) return fail("Type the customer’s email exactly to confirm.", { confirm: "Doesn’t match" });
    const email = u.email;
    const reviews = await Review.find({ user: u._id }).select("product").lean();
    await Promise.all([
      Review.deleteMany({ user: u._id }),
      Cart.deleteMany({ user: u._id }),
      StockAlert.deleteMany({ $or: [{ user: u._id }, { email }] }),
      Newsletter.deleteMany({ email }),
    ]);
    await User.updateOne(
      { _id: u._id },
      {
        $set: {
          firstName: "Deleted",
          lastName: "customer",
          email: `deleted-${u._id}@deleted.invalid`,
          status: "deleted",
          deletedAt: new Date(),
          addresses: [],
          wishlist: [],
          marketingOptIn: false,
          emailVerified: false,
        },
        $unset: { phone: 1, passwordHash: 1, staffNotes: 1, pendingEmail: 1, knownDevices: 1 },
      },
    );
    await revokeAllSessions(u._id);
    for (const pid of new Set(reviews.map((r) => String(r.product)))) {
      const slug = await recountRating(pid);
      updateTag(TAGS.reviews(pid));
      if (slug) updateTag(TAGS.product(slug));
    }
    await log("customer.delete", { type: "user", id, label: "deleted customer" });
    return { ok: true, message: "Account deleted. Their orders remain for your records." };
  });
}
