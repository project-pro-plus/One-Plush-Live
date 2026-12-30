import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { cents, imageRefSchema, SL_DISTRICTS, SL_PROVINCES, toJSONOptions } from "@/models/_shared";

/* ───────────────────────────── Cart ───────────────────────────── */
/** Server cart: one per user, or per signed guest id. Guest carts expire after 30 days idle. */
const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
    guestId: { type: String, unique: true, sparse: true, maxlength: 64 },
    email: { type: String, lowercase: true, maxlength: 254 }, // for abandoned-cart reminders (opt-in)
    items: [
      {
        _id: false,
        product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        variantId: { type: Schema.Types.ObjectId, required: true },
        qty: { type: Number, required: true, min: 1, max: 10 },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    savedForLater: [
      { _id: false, product: { type: Schema.Types.ObjectId, ref: "Product" }, variantId: Schema.Types.ObjectId },
    ],
    couponCode: { type: String, uppercase: true, maxlength: 40 },
    giftWrap: { type: Boolean, default: false },
    giftMessage: { type: String, maxlength: 300 },
    reminderSentAt: Date,
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } }, // guests only
  },
  { timestamps: true, optimisticConcurrency: true }, // two tabs can't overwrite each other's change
);
export type CartDoc = InferSchemaType<typeof cartSchema>;
export const Cart = (models.Cart as Model<CartDoc>) || model<CartDoc>("Cart", cartSchema);

/* ───────────────────────────── DeliveryZone ───────────────────────────── */
/** One document per district (25). Rates are editable in Admin → Settings → Delivery. */
const deliveryZoneSchema = new Schema(
  {
    district: { type: String, required: true, unique: true, enum: SL_DISTRICTS },
    province: { type: String, required: true, enum: SL_PROVINCES },
    zone: { type: String, required: true, enum: ["colombo", "suburbs", "outstation"] },
    standard: {
      baseCents: cents(), // first `baseWeightGrams`
      baseWeightGrams: { type: Number, default: 1000 },
      perExtraKgCents: { ...cents(), default: 0 },
      etaDays: { type: String, default: "2–4 working days" },
    },
    express: {
      available: { type: Boolean, default: false },
      surchargeCents: { ...cents(), default: 0 },
      etaDays: String,
    },
    codAvailable: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type DeliveryZoneDoc = InferSchemaType<typeof deliveryZoneSchema>;
export const DeliveryZone =
  (models.DeliveryZone as Model<DeliveryZoneDoc>) || model<DeliveryZoneDoc>("DeliveryZone", deliveryZoneSchema);

/* ───────────────────────────── Scope (shared by coupons & promotions) ───────────────────────────── */
const scopeSchema = new Schema(
  {
    allProducts: { type: Boolean, default: true },
    products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    brands: [{ type: Schema.Types.ObjectId, ref: "Brand" }],
    categories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    excludeProducts: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    excludeBrands: [{ type: Schema.Types.ObjectId, ref: "Brand" }],
    excludeCategories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    excludeSaleItems: { type: Boolean, default: false },
  },
  { _id: false },
);

/* ───────────────────────────── Coupon ───────────────────────────── */
const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9_-]{3,40}$/ },
    description: { type: String, maxlength: 200 },
    type: { type: String, required: true, enum: ["percent", "fixed", "free_delivery"] },
    value: { type: Number, default: 0, min: 0 }, // percent (1–100) or cents for fixed
    minOrderCents: { ...cents(), default: 0 },
    maxDiscountCents: cents(false),
    usageLimit: { type: Number, min: 1 },
    usageLimitPerCustomer: { type: Number, min: 1, default: 1 },
    usedCount: { type: Number, default: 0 },
    firstOrderOnly: { type: Boolean, default: false },
    registeredOnly: { type: Boolean, default: false },
    startsAt: Date,
    endsAt: Date,
    scope: { type: scopeSchema, default: () => ({}) },
    combinable: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type CouponDoc = InferSchemaType<typeof couponSchema>;
export const Coupon = (models.Coupon as Model<CouponDoc>) || model<CouponDoc>("Coupon", couponSchema);

const couponRedemptionSchema = new Schema(
  {
    coupon: { type: Schema.Types.ObjectId, ref: "Coupon", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    email: { type: String, lowercase: true, required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    discountCents: cents(),
  },
  { timestamps: true },
);
couponRedemptionSchema.index({ coupon: 1, email: 1 });
export const CouponRedemption =
  (models.CouponRedemption as Model<InferSchemaType<typeof couponRedemptionSchema>>) ||
  model("CouponRedemption", couponRedemptionSchema);

/* ───────────────────────────── Promotion (automatic) ───────────────────────────── */
const promotionSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    // Only "sale" is made now; the other kinds are older offers that no longer do anything.
    kind: {
      type: String,
      required: true,
      enum: ["sale", "flash_sale", "buy_x_get_y", "gift_with_purchase", "tiered", "free_delivery"],
    },
    active: { type: Boolean, default: true },
    startsAt: { type: Date, required: true },
    endsAt: Date,
    priority: { type: Number, default: 0 },
    combinable: { type: Boolean, default: false },
    scope: { type: scopeSchema, default: () => ({}) },
    discount: {
      type: { type: String, enum: ["percent", "fixed"] },
      value: Number,
      maxCents: cents(false),
    },
    /** The bag must reach this before the sale applies (optional). */
    minOrderCents: cents(false),
    buyXGetY: {
      buyQty: Number,
      getQty: Number,
      getPercentOff: { type: Number, min: 1, max: 100 },
      getProducts: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    },
    gift: {
      thresholdCents: cents(false),
      product: { type: Schema.Types.ObjectId, ref: "Product" },
      variantId: Schema.Types.ObjectId,
    },
    tiers: [{ _id: false, minSubtotalCents: cents(), percent: { type: Number, min: 1, max: 100 } }],
    freeDeliveryMinCents: cents(false),
    showCountdown: { type: Boolean, default: false }, // no longer used: an end date shows the countdown
    banner: {
      title: String,
      subtitle: String,
      href: String,
      // The home page flash sale button: the shop, a category or a product.
      buttonLabel: String,
      linkType: { type: String, enum: ["shop", "product", "category"] },
      linkId: Schema.Types.ObjectId,
      image: imageRefSchema, // slot: flash-sale (4:3), older ones promo-banner (3:1)
    },
    stats: {
      uses: { type: Number, default: 0 },
      revenueCents: { ...cents(), default: 0 },
      discountCents: { ...cents(), default: 0 },
    },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
promotionSchema.index({ active: 1, startsAt: 1, endsAt: 1 });
export type PromotionDoc = InferSchemaType<typeof promotionSchema>;
/** Admin → Offers order = priority, highest first (newest first on a tie). */
export const PROMOTION_ORDER = { priority: -1, createdAt: -1, _id: -1 } as const;
export const Promotion = (models.Promotion as Model<PromotionDoc>) || model<PromotionDoc>("Promotion", promotionSchema);

/* ───────────────────────────── Review ───────────────────────────── */
const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order" },
    authorName: { type: String, required: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    title: { type: String, maxlength: 120 },
    body: { type: String, required: true, maxlength: 3000 },
    photos: { type: [imageRefSchema], validate: [(v: unknown[]) => v.length <= 4, "Up to 4 photos"] }, // slot: review-photo
    verifiedPurchase: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "approved", "rejected", "spam"], default: "pending", index: true },
    reply: { body: { type: String, maxlength: 2000 }, by: { type: Schema.Types.ObjectId, ref: "User" }, at: Date },
    helpfulCount: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });
reviewSchema.index({ user: 1, product: 1 }, { unique: true });
export type ReviewDoc = InferSchemaType<typeof reviewSchema>;
export const Review = (models.Review as Model<ReviewDoc>) || model<ReviewDoc>("Review", reviewSchema);

/* ───────────────────────────── Newsletter ───────────────────────────── */
const newsletterSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    status: { type: String, enum: ["pending", "subscribed", "unsubscribed"], default: "pending", index: true },
    tokenHash: { type: String, select: false },
    tokenExp: { type: Date, select: false },
    source: { type: String, maxlength: 40 }, // home, footer, checkout, popup
    user: { type: Schema.Types.ObjectId, ref: "User" },
    confirmedAt: Date,
    unsubscribedAt: Date,
  },
  { timestamps: true },
);
export type NewsletterDoc = InferSchemaType<typeof newsletterSchema>;
export const Newsletter =
  (models.Newsletter as Model<NewsletterDoc>) || model<NewsletterDoc>("Newsletter", newsletterSchema);

/* ───────────────────────────── StockAlert (back in stock / price drop) ───────────────────────────── */
const stockAlertSchema = new Schema(
  {
    kind: { type: String, enum: ["restock", "price"], required: true },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    /** Price when they asked: a price alert fires once it goes lower. */
    priceCents: cents(false),
    notifiedAt: Date,
  },
  { timestamps: true },
);
stockAlertSchema.index({ product: 1, variantId: 1, kind: 1, notifiedAt: 1 });
stockAlertSchema.index({ email: 1, variantId: 1, kind: 1 }, { unique: true });
stockAlertSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 }); // 6 months
export type StockAlertDoc = InferSchemaType<typeof stockAlertSchema>;
export const StockAlert =
  (models.StockAlert as Model<StockAlertDoc>) || model<StockAlertDoc>("StockAlert", stockAlertSchema);
