import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { UPLOAD_SLOTS } from "@/lib/media/slots";
import { toJSONOptions } from "@/models/_shared";

/**
 * One uploaded image. Files live in R2 under `{key}/w{width}.webp`;
 * this document is the index (who uploaded it, where it's used, sizes).
 */
const mediaSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, maxlength: 200 },
    slot: { type: String, required: true, enum: Object.keys(UPLOAD_SLOTS), index: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    widths: { type: [Number], required: true },
    bytes: { type: Number, required: true }, // total of all variants
    blurDataURL: { type: String, maxlength: 2000 },
    alt: { type: String, default: "", maxlength: 200, trim: true },
    original: {
      name: { type: String, maxlength: 200 },
      format: { type: String, maxlength: 10 },
      bytes: Number,
      width: Number,
      height: Number,
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
    uploadedByEmail: { type: String, maxlength: 254 },
    status: { type: String, enum: ["ready", "deleted"], default: "ready", index: true },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

export type MediaDoc = InferSchemaType<typeof mediaSchema>;
export const Media = (models.Media as Model<MediaDoc>) || model<MediaDoc>("Media", mediaSchema);
