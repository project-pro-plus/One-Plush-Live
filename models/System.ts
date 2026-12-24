import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { STAFF_ROLES } from "@/models/User";

/* ───────────────────────────── AuditLog (append-only) ───────────────────────────── */
const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User" },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true, maxlength: 80 }, // "order.status.update"
    entity: { type: { type: String, maxlength: 40 }, id: String, label: String },
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String,
    userAgent: { type: String, maxlength: 400 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ "entity.type": 1, "entity.id": 1, createdAt: -1 });

// Read-only by design: block every update/delete path at the model level.
const immutable = function () {
  throw new Error("Audit log entries cannot be changed or deleted.");
};
for (const op of [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
] as const) {
  auditLogSchema.pre(op, immutable);
}

export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;
export const AuditLog = (models.AuditLog as Model<AuditLogDoc>) || model<AuditLogDoc>("AuditLog", auditLogSchema);

/* ───────────────────────────── SecurityEvent ───────────────────────────── */
const securityEventSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "login_success",
        "login_failed",
        "account_locked",
        "password_reset_requested",
        "password_changed",
        "email_changed",
        "2fa_code_sent",
        "2fa_failed",
        "new_device",
        "logout_all",
        "registered",
        "email_verified",
        "login_blocked_unverified",
        "admin_login_denied",
        "account_deletion_requested",
      ],
    },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    email: String,
    ip: String,
    userAgent: { type: String, maxlength: 400 },
    meta: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
securityEventSchema.index({ user: 1, createdAt: -1 });
securityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 }); // keep 1 year
export type SecurityEventDoc = InferSchemaType<typeof securityEventSchema>;
export type SecurityEventType = SecurityEventDoc["type"];
export const SecurityEvent =
  (models.SecurityEvent as Model<SecurityEventDoc>) || model<SecurityEventDoc>("SecurityEvent", securityEventSchema);

/* ───────────────────────────── Notification (admin dashboard bell) ───────────────────────────── */
const notificationSchema = new Schema(
  {
    type: { type: String, required: true, enum: ["new_order", "low_stock", "payment_failed", "new_review", "system"] },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, maxlength: 400 },
    href: String,
    roles: [{ type: String, enum: STAFF_ROLES }],
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // 90 days
export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification =
  (models.Notification as Model<NotificationDoc>) || model<NotificationDoc>("Notification", notificationSchema);

/* ───────────────────────────── StaffInvite ───────────────────────────── */
const staffInviteSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, required: true, enum: STAFF_ROLES },
    tokenHash: { type: String, required: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    acceptedAt: Date,
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true },
);
export type StaffInviteDoc = InferSchemaType<typeof staffInviteSchema>;
export const StaffInvite =
  (models.StaffInvite as Model<StaffInviteDoc>) || model<StaffInviteDoc>("StaffInvite", staffInviteSchema);

/* ───────────────────────────── RateLimitHit (fallback rate-limit store) ───────────────────────────── */
/** Used only when Upstash Redis isn't configured. One document per key per window; removed by TTL. */
const rateLimitHitSchema = new Schema(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
rateLimitHitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
type RateLimitHitDoc = { _id: string; count: number; expiresAt: Date };
export const RateLimitHit =
  (models.RateLimitHit as Model<RateLimitHitDoc>) || model<RateLimitHitDoc>("RateLimitHit", rateLimitHitSchema);
