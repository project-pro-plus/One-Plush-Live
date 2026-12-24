import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * Server-side sessions (cookie holds a random token; we store only its SHA-256).
 * Expired sessions are removed automatically by the TTL index.
 */
const sessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    kind: { type: String, enum: ["customer", "admin"], required: true },
    /** Sessions start "pending" after the password and become full only after the emailed code. */
    twoFactorPassed: { type: Boolean, default: false },
    /** The emailed sign-in code of a pending session: keyed hash, expiry, wrong guesses so far. */
    codeHash: { type: String, select: false },
    codeExp: { type: Date, select: false },
    codeTries: { type: Number, select: false },
    remember: { type: Boolean, default: false },
    device: { type: String, maxlength: 80 }, // "Chrome on Windows"
    userAgent: { type: String, maxlength: 400 },
    ip: { type: String, maxlength: 64 },
    lastSeenAt: { type: Date, default: Date.now },
    idleExpiresAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  { timestamps: true },
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type SessionDoc = InferSchemaType<typeof sessionSchema>;
export const Session = (models.Session as Model<SessionDoc>) || model<SessionDoc>("Session", sessionSchema);
