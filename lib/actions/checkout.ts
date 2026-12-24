"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/auth";
import { requireCustomer } from "@/lib/auth/guards";
import { registerUser } from "@/lib/auth/service";
import { currentCartOwner } from "@/lib/cart/session";
import type { Quote } from "@/lib/cart/types";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { notifyStaff } from "@/lib/admin/notify";
import { sendOrderPlaced, sendStatusEmail } from "@/lib/orders/emails";
import { refreshShelf } from "@/lib/orders/shelf";
import { placeOrder } from "@/lib/orders/place";
import { getOrderByToken } from "@/lib/orders/view";
import { rateLimit, retryText } from "@/lib/security/rate-limit";
import { requestInfo } from "@/lib/security/request";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { checkoutSchema, orderAccountSchema } from "@/lib/validation/checkout";
import { User } from "@/models/User";

function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  return fields;
}

export type CheckoutResult = {
  ok: false;
  error: string;
  fields?: Record<string, string>;
  /** Fresh prices, when they changed while the shopper was on the page. */
  quote?: Quote;
};

/** Places the order and goes to its confirmation page. Only returns when something needs attention. */
export async function placeOrderAction(input: unknown): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) };
  if (!isDbConfigured()) return { ok: false, error: "Checkout isn’t available right now." };

  const req = await requestInfo();
  const limit = await rateLimit("checkout", req.ip);
  if (!limit.ok) return { ok: false, error: `Too many attempts. Please try again ${retryText(limit.retryAfterSec)}.` };
  if (!(await verifyTurnstile(parsed.data.turnstileToken, req.ip)))
    return { ok: false, error: "Please complete the security check and try again." };

  const r = await placeOrder(await currentCartOwner(), parsed.data, req);
  if (!r.ok) return { ok: false, error: r.message, quote: r.quote };

  const path = `/order/${r.token}`;
  const online = parsed.data.payment === "payhere";
  if (r.isNew) {
    refreshShelf(r.touched, updateTag);
    const low = r.touched.flatMap((t) => t.low);
    after(() =>
      Promise.all([
        // An online order is confirmed (and emailed) when PayHere says it is paid.
        !online && sendOrderPlaced(r.orderId),
        ...r.expired.map((id) => sendStatusEmail(id, "cancelled", "Your payment didn’t arrive in time.")),
        low.length &&
          notifyStaff({
            type: "low_stock",
            title: "Low stock",
            body: low.join(" · "),
            href: "/admin/inventory?level=low",
            roles: ["super_admin", "admin", "manager", "inventory_staff"],
            email: true,
          }),
      ]),
    );
  }
  redirect(online ? `${path}/pay` : path);
}

/**
 * "Create an account" on the confirmation page. Name, email and phone come from the
 * order, never from the form. The account only opens, and only then gets this order,
 * after the link in the verification email is used.
 */
export async function createAccountFromOrderAction(input: unknown): Promise<ActionResult> {
  const parsed = orderAccountSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) };
  const order = await getOrderByToken(parsed.data.token);
  if (!order?.isGuest) return { ok: false, error: "This order already belongs to an account." };
  const r = await registerUser(
    {
      ...order.customer,
      password: parsed.data.password,
      newsletter: false,
      turnstileToken: parsed.data.turnstileToken,
    },
    await requestInfo(),
  );
  return r.ok
    ? { ok: true, message: r.message }
    : { ok: false, error: r.error, code: r.code, fields: r.field ? { [r.field]: r.error } : undefined };
}

/* ───────────────────────────── address book ───────────────────────────── */

const addressOp = z.strictObject({ id: z.string().regex(/^[a-f0-9]{24}$/), op: z.enum(["default", "remove"]) });

/** Changes only the signed-in customer's own addresses: the id is looked up inside their record. */
export async function addressAction(input: unknown): Promise<ActionResult> {
  const session = await requireCustomer();
  const parsed = addressOp.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Unknown address." };
  await connectDb();
  const user = await User.findById(session.user.id).select("addresses");
  const address = user?.addresses.id(parsed.data.id);
  if (!user || !address) return { ok: false, error: "Unknown address." };
  if (parsed.data.op === "remove") {
    const wasDefault = address.isDefault;
    address.deleteOne();
    if (wasDefault && user.addresses[0]) user.addresses[0].isDefault = true;
  } else {
    for (const a of user.addresses) a.isDefault = a === address;
  }
  await user.save();
  return { ok: true };
}
