import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { addressSchema, SL_PHONE, toJSONOptions } from "@/models/_shared";

export const STAFF_ROLES = [
  "super_admin",
  "admin",
  "manager",
  "order_staff",
  "inventory_staff",
  "content_editor",
] as const;
export const ROLES = ["customer", ...STAFF_ROLES] as const;
export type Role = (typeof ROLES)[number];

/**
 * Customers and staff. Secrets are `select: false` — they never leave the DB
 * unless a query asks for them explicitly (+passwordHash etc.).
 * Tokens are stored only as SHA-256 hashes.
 */
const userSchema = new Schema(
  {
    role: { type: String, enum: ROLES, default: "customer", index: true },
    firstName: { type: String, required: true, maxlength: 60, trim: true },
    lastName: { type: String, required: true, maxlength: 60, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, match: SL_PHONE },
    passwordHash: { type: String, select: false }, // Argon2id
    passwordChangedAt: Date,
    mustChangePassword: { type: Boolean, default: false },

    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: Date,
    verifyTokenHash: { type: String, select: false },
    verifyTokenExp: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExp: { type: Date, select: false },
    pendingEmail: { type: String, lowercase: true, trim: true, maxlength: 254, select: false },
    /** Code emailed to pendingEmail; the change happens only once it is entered. */
    emailCodeHash: { type: String, select: false },
    emailCodeExp: { type: Date, select: false },
    emailCodeTries: { type: Number, select: false },

    failedLogins: { type: Number, default: 0, select: false },
    lastVerificationSentAt: { type: Date, select: false },
    lockUntil: { type: Date, select: false },
    lastLoginAt: Date,
    /** SHA-256 of device cookies seen at successful sign-ins — a new one triggers the "new device" email. */
    knownDevices: { type: [String], select: false, default: [] },

    addresses: { type: [addressSchema], validate: [(v: unknown[]) => v.length <= 10, "Up to 10 addresses"] },
    wishlist: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    marketingOptIn: { type: Boolean, default: false },
    loyaltyPoints: { type: Number, default: 0, min: 0 },

    status: { type: String, enum: ["active", "blocked", "deleted"], default: "active", index: true },
    staffNotes: { type: String, maxlength: 2000 },
    deletedAt: Date,
    deletionRequestedAt: Date,
  },
  { timestamps: true, toJSON: toJSONOptions },
);

userSchema.index({ createdAt: -1 });
userSchema.index({ phone: 1 }, { sparse: true });

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = (models.User as Model<UserDoc>) || model<UserDoc>("User", userSchema);
