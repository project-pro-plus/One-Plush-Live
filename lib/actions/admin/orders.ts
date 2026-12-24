"use server";

import { after } from "next/server";
import { updateTag } from "next/cache";
import { trusted, Types } from "mongoose";
import { fail, guarded, parse } from "@/lib/admin/action";
import { notifyStaff } from "@/lib/admin/notify";
import {
  addressInput,
  manualOrderInput,
  noteInput,
  printInput,
  refundInput,
  statusInput,
  waybillInput,
} from "@/lib/admin/order-schemas";
import type { AdminResult } from "@/lib/admin/types";
import { provinceOf } from "@/lib/config/geo";
import { courier } from "@/lib/courier/pronto";
import {
  emailsCustomer,
  sendOrderConfirmation,
  sendOrderMessage,
  sendOrderPlaced,
  sendStatusEmail,
} from "@/lib/orders/emails";
import { changeStatus, confirmPayment, ensureInvoiceNumber, recordRefund } from "@/lib/orders/lifecycle";
import { createManualOrder } from "@/lib/orders/manual";
import { refreshShelf } from "@/lib/orders/shelf";
import { STATUS_LABEL } from "@/lib/orders/status";
import type { Touched } from "@/lib/orders/stock";
import { HttpError } from "@/lib/security/http";
import { Order } from "@/models/Order";
import { Product } from "@/models/Product";

const lowStockAlert = (touched: Touched[]) => {
  const low = touched.flatMap((t) => t.low);
  return (
    low.length > 0 &&
    notifyStaff({
      type: "low_stock",
      title: "Low stock",
      body: low.join(" · "),
      href: "/admin/inventory?level=low",
      roles: ["super_admin", "admin", "manager", "inventory_staff"],
      email: true,
    })
  );
};

const orderLabel = async (id: string) => (await Order.findById(id).select("orderNumber").lean())?.orderNumber ?? id;

/** Moves an order along. Stock, emails and the shop's pages follow automatically. */
export async function changeOrderStatusAction(input: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ actor, log }) => {
    const d = parse(statusInput, input);
    if (d.to === "refunded")
      return fail("Record the refund instead: it marks the order refunded when paid back in full.");
    if (d.to === "handed_to_courier" && !d.waybill)
      return fail("Enter the Pronto Lanka waybill number.", { waybill: "Enter the waybill number" });
    const notify = d.notify && emailsCustomer(d.to);
    const tracking = d.waybill ? (await courier.getTracking(d.waybill)).url : null;
    const { touched } = await changeStatus(d.id, {
      to: d.to,
      by: actor.id,
      note: d.note || undefined,
      waybill: d.waybill || undefined,
      trackingUrl: tracking ?? undefined,
      restock: d.restock,
      notified: notify,
    });
    refreshShelf(touched, updateTag);
    const label = await orderLabel(d.id);
    await log("order.status", { type: "order", id: d.id, label }, { after: { status: d.to, note: d.note } });
    after(() => Promise.all([notify && sendStatusEmail(d.id, d.to, d.note || undefined), lowStockAlert(touched)]));
    return {
      ok: true,
      message: `${label} is now “${STATUS_LABEL[d.to]}”${notify ? " — the customer was emailed" : ""}.`,
    };
  });
}

/** Cash collected by the courier, or a bank transfer that has arrived. */
export async function confirmPaymentAction(id: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ actor, log }) => {
    const orderId = parse(waybillInput.shape.id, id);
    const r = await confirmPayment(orderId, actor.id);
    refreshShelf(r.touched, updateTag);
    const label = await orderLabel(orderId);
    await log("order.payment_confirmed", { type: "order", id: orderId, label }, { after: { method: r.method } });
    // A bank transfer confirms the order now: the customer gets their confirmation.
    if (r.method === "bank_transfer") after(() => Promise.all([sendOrderPlaced(orderId), lowStockAlert(r.touched)]));
    return {
      ok: true,
      message: r.method === "cod" ? "Cash collection recorded." : "Payment confirmed — the order is now paid.",
    };
  });
}

/** Records a refund made in PayHere or by bank transfer. */
export async function recordRefundAction(input: unknown): Promise<AdminResult> {
  return guarded("orders:refund", async ({ actor, log }) => {
    const d = parse(refundInput, input);
    const r = await recordRefund(d.id, { amountCents: d.amount, note: d.note, by: actor.id });
    await log(
      "order.refund",
      { type: "order", id: d.id, label: r.orderNumber },
      { after: { amountCents: d.amount, note: d.note } },
    );
    if (d.notify)
      after(() =>
        r.full
          ? sendStatusEmail(d.id, "refunded", d.note)
          : sendOrderMessage(
              d.id,
              `We’ve refunded Rs. ${(d.amount / 100).toLocaleString("en-LK", { minimumFractionDigits: 2 })} to you (${d.note}).`,
            ),
      );
    return { ok: true, message: r.full ? "Full refund recorded." : "Part refund recorded." };
  });
}

export async function addOrderNoteAction(input: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ actor, log }) => {
    const d = parse(noteInput, input);
    const r = await Order.updateOne(
      { _id: d.id },
      { $push: { notes: { body: d.body, internal: !d.customer, by: new Types.ObjectId(actor.id), at: new Date() } } },
    );
    if (!r.matchedCount) return fail("That order no longer exists.");
    await log(d.customer ? "order.message" : "order.note", { type: "order", id: d.id, label: await orderLabel(d.id) });
    if (d.customer) after(() => sendOrderMessage(d.id, d.body));
    return { ok: true, message: d.customer ? "Note added and emailed to the customer." : "Internal note added." };
  });
}

/** The delivery address can be corrected until the parcel leaves. */
export async function updateOrderAddressAction(input: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ actor, log }) => {
    const d = parse(addressInput, input);
    const before = await Order.findById(d.id).select("orderNumber status shippingAddress").lean();
    if (!before) return fail("That order no longer exists.");
    if (!["pending_payment", "paid", "processing", "packed"].includes(before.status))
      return fail("The parcel has already left — ask Pronto Lanka to redirect it.");
    const address = {
      firstName: d.firstName,
      lastName: d.lastName,
      phone: d.phone,
      line1: d.line1,
      line2: d.line2 || undefined,
      city: d.city,
      district: d.district,
      province: provinceOf(d.district),
      postalCode: d.postalCode || undefined,
      landmark: d.landmark || undefined,
    };
    await Order.updateOne(
      { _id: d.id },
      {
        $set: { shippingAddress: address, "delivery.district": d.district },
        $push: {
          notes: { body: "Delivery address changed", internal: true, by: new Types.ObjectId(actor.id), at: new Date() },
        },
      },
    );
    await log(
      "order.address",
      { type: "order", id: d.id, label: before.orderNumber },
      { before: before.shippingAddress, after: address },
    );
    const fee = before.shippingAddress?.district !== d.district;
    return {
      ok: true,
      message: fee ? "Address saved. The district changed — the delivery fee was not recalculated." : "Address saved.",
    };
  });
}

export async function setWaybillAction(input: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ log }) => {
    const d = parse(waybillInput, input);
    const url = d.waybill ? (await courier.getTracking(d.waybill)).url : null;
    const r = await Order.updateOne(
      { _id: d.id },
      d.waybill
        ? { $set: { "courier.waybill": d.waybill, ...(url ? { "courier.trackingUrl": url } : {}) } }
        : { $unset: { "courier.waybill": 1, "courier.trackingUrl": 1 } },
    );
    if (!r.matchedCount) return fail("That order no longer exists.");
    await log(
      "order.waybill",
      { type: "order", id: d.id, label: await orderLabel(d.id) },
      { after: { waybill: d.waybill } },
    );
    return { ok: true, message: d.waybill ? "Waybill saved." : "Waybill removed." };
  });
}

export async function resendConfirmationAction(id: unknown): Promise<AdminResult> {
  return guarded("orders:update", async ({ log }) => {
    const orderId = parse(waybillInput.shape.id, id);
    const o = await Order.findById(orderId).select("orderNumber status").lean();
    if (!o) return fail("That order no longer exists.");
    await sendOrderConfirmation(orderId);
    await log("order.resend_confirmation", { type: "order", id: orderId, label: o.orderNumber });
    return { ok: true, message: "Confirmation email sent again." };
  });
}

/**
 * Called by the print page after the print dialog closes. Gives each order its
 * invoice number (once) and logs who printed what, so reprints are visible.
 */
export async function markPrintedAction(input: unknown): Promise<AdminResult<{ count: number }>> {
  return guarded("invoices:print", async ({ actor, log }) => {
    const d = parse(printInput, input);
    const now = new Date();
    const orders = await Order.find({ _id: trusted({ $in: d.ids }) })
      .select("orderNumber invoice.printed")
      .lean();
    for (const o of orders) {
      if (d.kind === "invoice") await ensureInvoiceNumber(o._id);
      await Order.updateOne(
        { _id: o._id },
        {
          ...(d.kind === "invoice"
            ? {
                $set: {
                  "invoice.printed": true,
                  "invoice.printedAt": now,
                  "invoice.printedBy": new Types.ObjectId(actor.id),
                },
              }
            : {}),
          $inc: { "invoice.printCount": 1 },
          $push: {
            "invoice.printLog": {
              $each: [{ at: now, by: new Types.ObjectId(actor.id), width: d.width, reprint: !!o.invoice?.printed }],
              $slice: -50,
            },
          },
        },
      );
    }
    await log(
      `print.${d.kind}`,
      {
        type: "order",
        label: orders
          .map((o) => o.orderNumber)
          .join(", ")
          .slice(0, 200),
      },
      { after: { width: d.width, count: orders.length } },
    );
    return { ok: true, data: { count: orders.length } };
  });
}

export async function createManualOrderAction(input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("orders:update", async ({ actor, log }) => {
    const d = parse(manualOrderInput, input);
    if (d.alreadyPaid && d.payment !== "bank_transfer")
      return fail("Only a bank transfer can be marked as already paid.");
    const r = await createManualOrder(d, actor.id);
    refreshShelf(r.touched, updateTag);
    await log(
      "order.create_manual",
      { type: "order", id: r.orderId, label: r.orderNumber },
      { after: { source: d.source } },
    );
    let paid = false;
    if (d.alreadyPaid) {
      const p = await confirmPayment(r.orderId, actor.id).catch((e: unknown) => {
        if (e instanceof HttpError) return null;
        throw e;
      });
      if (p) {
        paid = true;
        refreshShelf(p.touched, updateTag);
      }
    }
    after(() =>
      Promise.all([
        d.sendEmail && (d.payment === "cod" || paid ? sendOrderPlaced(r.orderId) : sendOrderConfirmation(r.orderId)),
        lowStockAlert(r.touched),
      ]),
    );
    return { ok: true, message: `Order ${r.orderNumber} created.`, data: { id: r.orderId } };
  });
}

export type VariantHit = {
  variantId: string;
  title: string;
  variant: string | null;
  sku: string;
  priceCents: number;
  available: number | null;
};

/** Product search for the manual order form. */
export async function searchVariantsAction(q: unknown): Promise<AdminResult<VariantHit[]>> {
  return guarded("orders:update", async () => {
    const text = typeof q === "string" ? q.trim().slice(0, 60) : "";
    if (text.length < 2) return { ok: true, data: [] };
    const rx = trusted({ $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
    const products = await Product.find({
      status: "active",
      $or: [{ title: rx }, { brandName: rx }, { "variants.sku": rx }],
    })
      .select("title brandName availability variants")
      .limit(15)
      .lean();
    const hits = products.flatMap((p) =>
      p.variants
        .filter((v) => v.active)
        .map((v) => ({
          variantId: String((v as { _id?: unknown })._id),
          title: `${p.brandName} ${p.title}`,
          variant: v.name || [v.shade?.name, v.size].filter(Boolean).join(" · ") || null,
          sku: v.sku,
          priceCents: v.priceCents,
          available: p.availability === "preorder" ? null : v.stock - v.reserved,
        })),
    );
    return { ok: true, data: hits.slice(0, 30) };
  });
}
