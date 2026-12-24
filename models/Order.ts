import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { addressSchema, cents, imageRefSchema, SL_PHONE, toJSONOptions } from "@/models/_shared";

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "packed",
  "handed_to_courier",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
  "returned",
  "failed",
] as const;

export const PAYMENT_METHODS = ["payhere", "cod", "bank_transfer"] as const;
export const PAYMENT_STATUSES = [
  "pending",
  "awaiting_slip",
  "paid",
  "failed",
  "cancelled",
  "refunded",
  "partially_refunded",
  "chargeback",
] as const;

/** Snapshot of what was bought — never changes even if the product later does. */
const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    sku: { type: String, required: true },
    title: { type: String, required: true },
    brandName: String,
    variantName: String,
    slug: String, // product link and picture on the order page
    categoryPath: String,
    image: imageRefSchema,
    unitPriceCents: cents(),
    compareAtCents: cents(false),
    qty: { type: Number, required: true, min: 1, max: 99 },
    lineDiscountCents: { ...cents(), default: 0 },
    lineTotalCents: cents(),
    availability: { type: String, enum: ["ready", "preorder"], default: "ready" },
    preOrderEtaDays: Number,
    isGift: { type: Boolean, default: false }, // gift-with-purchase line
  },
  { _id: true },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // OP-2026-000123
    user: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true }, // null = guest
    customer: {
      email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
      phone: { type: String, required: true, match: SL_PHONE },
      firstName: { type: String, required: true, maxlength: 60 },
      lastName: { type: String, required: true, maxlength: 60 },
    },
    /** Guest order view link: random token, only its hash stored (no IDOR). */
    accessTokenHash: { type: String, select: false, index: { unique: true, sparse: true } },
    /** One per checkout attempt (from the browser): a double click or retry can never create two orders. */
    checkoutKey: { type: String, select: false, index: { unique: true, sparse: true }, maxlength: 64 },

    items: { type: [orderItemSchema], validate: [(v: unknown[]) => v.length > 0, "Order has no items"] },
    pricing: {
      subtotalCents: cents(),
      discountCents: { ...cents(), default: 0 },
      deliveryCents: { ...cents(), default: 0 },
      codFeeCents: { ...cents(), default: 0 },
      giftWrapCents: { ...cents(), default: 0 },
      taxCents: { ...cents(), default: 0 }, // VAT portion (informational if prices include VAT)
      totalCents: cents(),
      currency: { type: String, enum: ["LKR"], default: "LKR" },
    },
    discounts: [
      {
        _id: false,
        kind: { type: String, enum: ["coupon", "promotion"] },
        code: String,
        promotion: { type: Schema.Types.ObjectId, ref: "Promotion" },
        coupon: { type: Schema.Types.ObjectId, ref: "Coupon" },
        label: String,
        amountCents: cents(),
      },
    ],

    shippingAddress: { type: addressSchema, required: true },
    delivery: {
      method: { type: String, enum: ["standard", "express"], default: "standard" },
      zone: { type: Schema.Types.ObjectId, ref: "DeliveryZone" },
      district: String,
      estimatedDays: String,
    },
    giftWrap: { type: Boolean, default: false },
    giftMessage: { type: String, maxlength: 300 },
    customerNote: { type: String, maxlength: 500 },

    payment: {
      method: { type: String, enum: PAYMENT_METHODS, required: true },
      status: { type: String, enum: PAYMENT_STATUSES, default: "pending", index: true },
      payhereId: { type: String, index: true, sparse: true },
      paidAt: Date,
      refundedCents: { ...cents(), default: 0 },
      codCollectedAt: Date,
      bankSlip: { key: String, uploadedAt: Date, approvedBy: { type: Schema.Types.ObjectId, ref: "User" } }, // private bucket
    },

    status: { type: String, enum: ORDER_STATUSES, default: "pending_payment", index: true },
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: ORDER_STATUSES },
        at: { type: Date, default: Date.now },
        by: { type: Schema.Types.ObjectId, ref: "User" },
        note: { type: String, maxlength: 500 },
        notifiedCustomer: Boolean,
      },
    ],

    courier: {
      provider: { type: String, default: "Pronto Lanka" },
      waybill: { type: String, trim: true, maxlength: 60 },
      trackingUrl: String,
      handedAt: Date,
      deliveredAt: Date,
    },

    invoice: {
      number: { type: String, unique: true, sparse: true }, // INV-2026-000123
      printed: { type: Boolean, default: false },
      printedAt: Date,
      printedBy: { type: Schema.Types.ObjectId, ref: "User" },
      printCount: { type: Number, default: 0 },
      printLog: [
        {
          _id: false,
          at: { type: Date, default: Date.now },
          by: { type: Schema.Types.ObjectId, ref: "User" },
          width: { type: String, enum: ["80mm", "100mm", "a4"] },
          reprint: Boolean,
        },
      ],
    },

    notes: [
      {
        body: { type: String, required: true, maxlength: 2000 },
        internal: { type: Boolean, default: true },
        by: { type: Schema.Types.ObjectId, ref: "User" },
        at: { type: Date, default: Date.now },
      },
    ],

    /** Stock is held until this time for unpaid PayHere orders, then released by cron. */
    stockReservedUntil: Date,
    source: { type: String, enum: ["web", "manual", "whatsapp", "phone"], default: "web" },
    ip: { type: String, maxlength: 64 },
    placedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ "customer.email": 1, createdAt: -1 });
orderSchema.index({ "customer.phone": 1 });
orderSchema.index({ "invoice.printed": 1, status: 1, createdAt: 1 }); // "print all unprinted"
orderSchema.index({ "shippingAddress.district": 1, createdAt: -1 });
orderSchema.index({ status: 1, stockReservedUntil: 1 });

export type OrderDoc = InferSchemaType<typeof orderSchema>;
export const Order = (models.Order as Model<OrderDoc>) || model<OrderDoc>("Order", orderSchema);

/* ───────────────────────────── Counter (order / invoice numbers) ───────────────────────────── */
const counterSchema = new Schema({ _id: { type: String, required: true }, seq: { type: Number, default: 0 } });
export const Counter =
  (models.Counter as Model<{ _id: string; seq: number }>) ||
  model<{ _id: string; seq: number }>("Counter", counterSchema);

/** Atomic, gap-tolerant sequence: nextNumber("OP", 2026) → "OP-2026-000124". */
export async function nextNumber(prefix: "OP" | "INV", year: number) {
  const c = await Counter.findOneAndUpdate(
    { _id: `${prefix}-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `${prefix}-${year}-${String(c.seq).padStart(6, "0")}`;
}

/* ───────────────────────────── Payment (PayHere log) ───────────────────────────── */
const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", index: true },
    orderNumber: { type: String, index: true },
    provider: { type: String, enum: ["payhere"], default: "payhere" },
    paymentId: String,
    statusCode: Number, // 2 success · 0 pending · −1 cancelled · −2 failed · −3 chargeback
    status: { type: String, enum: PAYMENT_STATUSES },
    method: String, // VISA, MASTER, AMEX, EZCASH, MCASH, GENIE, FRIMI …
    amountCents: cents(false),
    currency: String,
    cardMask: String,
    md5Verified: { type: Boolean, required: true },
    amountMatched: Boolean,
    /** paymentId + statusCode — duplicate notifications are ignored. */
    idempotencyKey: { type: String, unique: true, sparse: true },
    raw: { type: Schema.Types.Mixed, select: false },
    receivedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export const Payment = (models.Payment as Model<PaymentDoc>) || model<PaymentDoc>("Payment", paymentSchema);
