import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { cents, imageRefSchema, seoSchema, toJSONOptions } from "@/models/_shared";

const slug = {
  type: String,
  required: true,
  lowercase: true,
  trim: true,
  maxlength: 100,
  match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
};

/* ───────────────────────────── Banner (hero slides, promo banners, popups) ───────────────────────────── */
const bannerSchema = new Schema(
  {
    placement: {
      type: String,
      required: true,
      enum: ["hero", "home_promo", "category", "brand", "mega_menu", "popup"],
      index: true,
    },
    name: { type: String, required: true, maxlength: 80 }, // internal
    eyebrow: { type: String, maxlength: 60 },
    title: { type: String, maxlength: 140 }, // wrap one word in *asterisks* for the italic accent
    body: { type: String, maxlength: 400 },
    ctas: [{ _id: false, label: { type: String, maxlength: 30 }, href: { type: String, maxlength: 300 } }],
    imageDesktop: imageRefSchema, // hero: slot hero-desktop (16:9) · promo: promo-banner (3:1) · mega_menu: menu-promo (3:2)
    imageMobile: imageRefSchema, // hero: slot hero-mobile (4:5)
    video: { url: String, poster: imageRefSchema }, // poster: slot video-poster (16:9)
    target: {
      categories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
      brand: { type: Schema.Types.ObjectId, ref: "Brand" },
    },
    popup: { frequencyDays: Number, delaySeconds: Number, collectEmail: Boolean },
    startsAt: Date,
    endsAt: Date,
    position: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
bannerSchema.index({ placement: 1, active: 1, position: 1 });
export type BannerDoc = InferSchemaType<typeof bannerSchema>;
export const Banner = (models.Banner as Model<BannerDoc>) || model<BannerDoc>("Banner", bannerSchema);

/* ───────────────────────────── Page (static content) ───────────────────────────── */
const pageSchema = new Schema(
  {
    slug: { ...slug, unique: true }, // about, delivery, returns, privacy …
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, maxlength: 100000 }, // sanitised HTML
    faqs: [{ _id: false, q: { type: String, maxlength: 300 }, a: { type: String, maxlength: 3000 } }],
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    seo: seoSchema,
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type PageDoc = InferSchemaType<typeof pageSchema>;
export const Page = (models.Page as Model<PageDoc>) || model<PageDoc>("Page", pageSchema);

/* ───────────────────────────── Post (Journal / The Ritual Edit) ───────────────────────────── */
const postSchema = new Schema(
  {
    slug: { ...slug, unique: true },
    title: { type: String, required: true, maxlength: 160 },
    excerpt: { type: String, maxlength: 300 },
    cover: imageRefSchema, // slot: post-cover (3:2)
    body: { type: String, maxlength: 100000 }, // sanitised HTML
    tags: [String],
    relatedProducts: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    author: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    publishedAt: Date,
    seo: seoSchema,
  },
  { timestamps: true, toJSON: toJSONOptions },
);
postSchema.index({ status: 1, publishedAt: -1 });
export type PostDoc = InferSchemaType<typeof postSchema>;
export const Post = (models.Post as Model<PostDoc>) || model<PostDoc>("Post", postSchema);

/* ───────────────────────────── Setting (singleton) ───────────────────────────── */
/**
 * Everything editable in Admin → Settings. Exactly one document: { _id: "store" }.
 * Secrets (PayHere merchant secret, API keys) are NEVER stored here — env only.
 */
const settingSchema = new Schema(
  {
    _id: { type: String, default: "store" },
    store: {
      name: String,
      domain: String,
      email: String,
      phoneDisplay: String,
      phoneE164: String,
      whatsapp: String,
      address: String,
      mapUrl: String,
      hours: String,
      social: { instagram: String, facebook: String, tiktok: String, youtube: String },
    },
    branding: { tagline: String, heritageShort: String, heritageLong: String },
    announcements: [
      { _id: false, text: { type: String, maxlength: 120 }, href: String, active: { type: Boolean, default: true } },
    ],
    homeSections: [{ _id: false, key: String, visible: { type: Boolean, default: true }, position: Number }],
    /** Main menu labels and order, and footer links (validated by lib/content/schemas.ts before saving). */
    menus: { main: Schema.Types.Mixed, footer: Schema.Types.Mixed },
    currency: { type: String, default: "LKR" },
    tax: {
      vatPercent: { type: Number, default: 0 },
      pricesIncludeVat: { type: Boolean, default: true },
      vatNumber: String,
    },
    payments: {
      payhere: {
        enabled: { type: Boolean, default: true },
        mode: { type: String, enum: ["sandbox", "live"], default: "sandbox" },
      },
      cod: {
        enabled: { type: Boolean, default: false },
        maxOrderCents: cents(false),
        feeCents: { ...cents(), default: 0 },
      },
      bankTransfer: { enabled: { type: Boolean, default: false }, instructions: { type: String, maxlength: 2000 } },
    },
    delivery: {
      freeThresholdCents: cents(false),
      readyToDispatchDays: String,
      preOrderEtaDays: Number,
      courierName: { type: String, default: "Pronto Lanka" },
      trackingUrlTemplate: String, // e.g. https://…/track?waybill={waybill}
      pickupAddress: String,
      accountNo: String,
    },
    giftWrap: { enabled: { type: Boolean, default: false }, feeCents: { ...cents(), default: 0 } },
    invoice: {
      printerWidth: { type: String, enum: ["80mm", "100mm", "a4"], default: "80mm" },
      footerText: { type: String, maxlength: 300 },
      returnPolicyLine: { type: String, maxlength: 200 },
    },
    seo: { defaultTitle: String, defaultDescription: String, ogImage: imageRefSchema },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: toJSONOptions },
);
export type SettingDoc = InferSchemaType<typeof settingSchema>;
export const Setting = (models.Setting as Model<SettingDoc>) || model<SettingDoc>("Setting", settingSchema);
