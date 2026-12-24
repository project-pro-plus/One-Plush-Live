"use server";

import { after } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import {
  alertInput,
  deletionInput,
  emailChangeInput,
  emailCodeInput,
  profileInput,
  reviewInput,
  trackInput,
} from "@/lib/account/schemas";
import {
  confirmEmailChange,
  requestDeletion,
  requestEmailChange,
  updateProfile,
  type AccountResult,
} from "@/lib/account/service";
import { notifyStaff } from "@/lib/admin/notify";
import { subscribeAlert } from "@/lib/alerts/subscribe";
import { readSession } from "@/lib/auth/session";
import { requireCustomer } from "@/lib/auth/guards";
import { applyCartOp } from "@/lib/cart/service";
import { ensureCartOwner } from "@/lib/cart/session";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { getCustomerOrder, purchasedProduct } from "@/lib/orders/account";
import { trackOrder, type TrackView } from "@/lib/orders/track";
import { rateLimit, retryText } from "@/lib/security/rate-limit";
import { requestInfo } from "@/lib/security/request";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { Review } from "@/models/Commerce";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

type Fail = { ok: false; error: string; field?: string };
const invalid = (e: z.ZodError): Fail => ({
  ok: false,
  error: e.issues[0]?.message ?? "Please check the form.",
  field: e.issues[0]?.path.join("."),
});

/** Runs a customer action; a lost session or a crash gives a friendly message, never a stack trace. */
async function asCustomer<T extends { ok: boolean }>(
  fn: (s: Awaited<ReturnType<typeof requireCustomer>>) => Promise<T | Fail>,
): Promise<T | Fail> {
  if (!isDbConfigured()) return { ok: false, error: "Accounts aren’t available yet." };
  try {
    return await fn(await requireCustomer());
  } catch (err) {
    if ((err as { status?: number }).status === 401) return { ok: false, error: "Please sign in again." };
    console.error("account action failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateProfileAction(input: unknown): Promise<AccountResult> {
  return asCustomer(async (s) => {
    const d = profileInput.safeParse(input);
    return d.success ? updateProfile(s.user.id, d.data) : invalid(d.error);
  });
}

export async function requestEmailChangeAction(input: unknown): Promise<AccountResult> {
  return asCustomer(async (s) => {
    const d = emailChangeInput.safeParse(input);
    return d.success
      ? requestEmailChange(s.user.id, d.data.email, d.data.password, await requestInfo())
      : invalid(d.error);
  });
}

export async function confirmEmailChangeAction(input: unknown): Promise<AccountResult> {
  return asCustomer(async (s) => {
    const d = emailCodeInput.safeParse(input);
    return d.success ? confirmEmailChange(s.user.id, s.id, d.data.code, await requestInfo()) : invalid(d.error);
  });
}

export async function requestDeletionAction(input: unknown): Promise<AccountResult> {
  return asCustomer(async (s) => {
    const d = deletionInput.safeParse(input);
    return d.success ? requestDeletion(s.user.id, d.data.password, await requestInfo()) : invalid(d.error);
  });
}

/** Puts an earlier order's items back in the bag (what's still sold; today's prices). */
export async function reorderAction(orderNumber: string): Promise<{ ok: true; added: number; skipped: number } | Fail> {
  return asCustomer(async (s) => {
    const limited = await rateLimit("cart", s.user.id);
    if (!limited.ok) return { ok: false, error: `Please try again ${retryText(limited.retryAfterSec)}.` };
    const order = await getCustomerOrder(s.user.id, String(orderNumber));
    if (!order) return { ok: false, error: "We couldn’t find that order." };
    const owner = await ensureCartOwner();
    let added = 0;
    let skipped = 0;
    for (const i of order.items.filter((x) => !x.isGift)) {
      const before = added;
      try {
        const view = await applyCartOp(owner, { op: "add", variantId: i.variantId, qty: Math.min(i.qty, 10) });
        if (view.lines.some((l) => l.variantId === i.variantId)) added++;
      } catch {
        /* no longer sold */
      }
      if (added === before) skipped++;
    }
    return { ok: true, added, skipped };
  });
}

export async function submitReviewAction(input: unknown): Promise<AccountResult> {
  return asCustomer(async (s) => {
    const d = reviewInput.safeParse(input);
    if (!d.success) return invalid(d.error);
    const limited = await rateLimit("review", s.user.id);
    if (!limited.ok)
      return {
        ok: false,
        error: `You’ve written a few reviews already. Please try again ${retryText(limited.retryAfterSec)}.`,
      };
    await connectDb();
    const p = await Product.findOne({ _id: d.data.productId, status: "active" }).select("title brandName").lean();
    if (!p) return { ok: false, error: "This product isn’t available." };
    const u = await User.findById(s.user.id).select("firstName lastName").lean();
    if (!u) return { ok: false, error: "Please sign in again." };
    const order = await purchasedProduct(s.user.id, d.data.productId);
    await Review.updateOne(
      { user: new Types.ObjectId(s.user.id), product: p._id },
      {
        $set: {
          authorName: `${u.firstName} ${u.lastName.charAt(0)}.`.trim(),
          rating: d.data.rating,
          title: d.data.title || undefined,
          body: d.data.body,
          verifiedPurchase: !!order,
          order: order ?? undefined,
          status: "pending",
        },
      },
      { upsert: true, runValidators: true },
    );
    after(() =>
      notifyStaff({
        type: "new_review",
        title: `New ${d.data.rating}★ review: ${p.brandName} ${p.title}`,
        body: d.data.body.slice(0, 200),
        href: "/admin/reviews",
        roles: ["super_admin", "admin", "manager", "content_editor"],
      }),
    );
    return { ok: true, message: "Thank you! Your review will appear once we’ve checked it (usually within a day)." };
  });
}

export async function subscribeAlertAction(input: unknown): Promise<AccountResult> {
  const d = alertInput.safeParse(input);
  if (!d.success) return invalid(d.error);
  if (!isDbConfigured()) return { ok: false, error: "Alerts aren’t available yet." };
  const req = await requestInfo();
  const limited = await rateLimit("alert", req.ip);
  if (!limited.ok) return { ok: false, error: `Please try again ${retryText(limited.retryAfterSec)}.` };
  const s = await readSession("customer");
  let email = s?.user.email ?? "";
  if (!s) {
    if (!d.data.email) return { ok: false, field: "email", error: "Enter your email address." };
    if (!(await verifyTurnstile(d.data.turnstileToken, req.ip)))
      return { ok: false, error: "Please complete the security check and try again." };
    email = d.data.email;
  }
  try {
    return await subscribeAlert({ variantId: d.data.variantId, kind: d.data.kind, email, userId: s?.user.id });
  } catch (err) {
    console.error("alert sign-up failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export type TrackResult = { ok: true; order: TrackView } | Fail;

export async function trackOrderAction(input: unknown): Promise<TrackResult> {
  const d = trackInput.safeParse(input);
  if (!d.success) return invalid(d.error);
  if (!isDbConfigured()) return { ok: false, error: "Order tracking isn’t available yet." };
  const req = await requestInfo();
  const limited = await rateLimit("track", req.ip);
  if (!limited.ok)
    return { ok: false, error: `Too many look-ups. Please try again ${retryText(limited.retryAfterSec)}.` };
  try {
    const order = await trackOrder(d.data.orderNumber, d.data.contact);
    return order
      ? { ok: true, order }
      : {
          ok: false,
          error:
            "We couldn’t find an order with those details. Check the order number and use the email or phone given at checkout.",
        };
  } catch (err) {
    console.error("track failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
