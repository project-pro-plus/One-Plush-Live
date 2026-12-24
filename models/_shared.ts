import { Schema } from "mongoose";
import { UPLOAD_SLOTS } from "@/lib/media/slots";

/**
 * Shared sub-schemas.
 *
 * MONEY: every amount is stored as an INTEGER number of cents (LKR × 100), in
 * fields ending in `Cents`. Rs. 12,500.00 → 1250000. No floating-point totals.
 */
export const cents = (required = true) => ({
  type: Number,
  required,
  min: 0,
  validate: { validator: Number.isInteger, message: "Amounts are stored as whole cents" },
});

/** An uploaded image embedded on a document (denormalised from `Media` so listings need no join). */
export const imageRefSchema = new Schema(
  {
    media: { type: Schema.Types.ObjectId, ref: "Media" },
    key: { type: String, required: true, maxlength: 200 },
    slot: { type: String, required: true, enum: Object.keys(UPLOAD_SLOTS) },
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 },
    widths: { type: [Number], required: true },
    blurDataURL: { type: String, maxlength: 2000 },
    alt: { type: String, default: "", maxlength: 200, trim: true },
  },
  { _id: false },
);

export const seoSchema = new Schema(
  {
    title: { type: String, maxlength: 70, trim: true },
    description: { type: String, maxlength: 170, trim: true },
    ogImage: imageRefSchema,
    noindex: { type: Boolean, default: false },
  },
  { _id: false },
);

export const SL_PROVINCES = [
  "Western",
  "Central",
  "Southern",
  "Northern",
  "Eastern",
  "North Western",
  "North Central",
  "Uva",
  "Sabaragamuwa",
] as const;

export const SL_DISTRICTS = [
  "Colombo",
  "Gampaha",
  "Kalutara",
  "Kandy",
  "Matale",
  "Nuwara Eliya",
  "Galle",
  "Matara",
  "Hambantota",
  "Jaffna",
  "Kilinochchi",
  "Mannar",
  "Vavuniya",
  "Mullaitivu",
  "Batticaloa",
  "Ampara",
  "Trincomalee",
  "Kurunegala",
  "Puttalam",
  "Anuradhapura",
  "Polonnaruwa",
  "Badulla",
  "Monaragala",
  "Ratnapura",
  "Kegalle",
] as const;

/** Sri Lankan mobile/landline in local format: 0XXXXXXXXX. */
export const SL_PHONE = /^0\d{9}$/;

export const addressSchema = new Schema(
  {
    label: { type: String, maxlength: 40, trim: true },
    firstName: { type: String, required: true, maxlength: 60, trim: true },
    lastName: { type: String, required: true, maxlength: 60, trim: true },
    phone: { type: String, required: true, match: SL_PHONE },
    line1: { type: String, required: true, maxlength: 120, trim: true },
    line2: { type: String, maxlength: 120, trim: true },
    city: { type: String, required: true, maxlength: 60, trim: true },
    district: { type: String, required: true, enum: SL_DISTRICTS },
    province: { type: String, required: true, enum: SL_PROVINCES },
    postalCode: { type: String, maxlength: 10, trim: true },
    landmark: { type: String, maxlength: 120, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

/** Applied to every schema: clean JSON (id instead of _id, no __v). */
export const toJSONOptions = {
  virtuals: true,
  versionKey: false,
  transform(_doc: unknown, ret: Record<string, unknown>) {
    delete ret._id;
    return ret;
  },
};
