import "server-only";
import { createElement } from "react";
import { trusted } from "mongoose";
import { AbandonedBag } from "@/emails/alerts";
import { SITE_URL } from "@/emails/layout";
import { getCartView } from "@/lib/cart/service";
import { connectDb } from "@/lib/db/connect";
import { sendEmailSafe } from "@/lib/email/send";
import { Cart } from "@/models/Commerce";
import { User } from "@/models/User";

const HOUR = 3600_000;

/**
 * One reminder per bag (at most one a week), 3–48 hours after it was last touched, and only to people who
 * agreed to hear from us (account newsletter choice). Items no longer sold are left
 * out; an empty result sends nothing.
 */
export async function sendBagReminders(now = Date.now()): Promise<number> {
  await connectDb();
  const carts = await Cart.find({
    user: trusted({ $ne: null }),
    "items.0": trusted({ $exists: true }),
    $or: [{ reminderSentAt: null }, { reminderSentAt: trusted({ $lt: new Date(now - 7 * 24 * HOUR) }) }],
    updatedAt: trusted({ $lt: new Date(now - 3 * HOUR), $gt: new Date(now - 48 * HOUR) }),
  })
    .select("user reminderSentAt")
    .limit(200)
    .lean();
  let sent = 0;
  for (const c of carts) {
    // Claimed first, so two runs at once never send twice.
    const claimed = await Cart.updateOne(
      { _id: c._id, reminderSentAt: c.reminderSentAt ?? null },
      { $set: { reminderSentAt: new Date(now) } },
      { timestamps: false },
    );
    if (!claimed.modifiedCount) continue;
    const u = await User.findOne({ _id: c.user, status: "active", marketingOptIn: true })
      .select("email firstName")
      .lean();
    if (!u) continue;
    const view = await getCartView({ userId: String(c.user) });
    const items = view.lines.filter((l) => !l.issue).map((l) => `${l.brandName} ${l.title}`);
    if (!items.length) continue;
    await sendEmailSafe({
      to: u.email,
      subject: "Your bag is waiting",
      react: createElement(AbandonedBag, { firstName: u.firstName, items: items.slice(0, 6), url: `${SITE_URL}/cart` }),
      from: "hello",
    });
    sent++;
  }
  return sent;
}
