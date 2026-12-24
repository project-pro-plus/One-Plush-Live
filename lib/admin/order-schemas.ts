import { z } from "zod";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { int, objectId, optionalRupees, requiredText, rupees, text } from "@/lib/admin/fields";
import { emailSchema, phoneSchema } from "@/lib/validation/auth";
import { ORDER_STATUSES } from "@/models/Order";

/** Admin order forms (client-safe; checked again on the server). */
const district = z.string().refine((d) => DISTRICT_NAMES.includes(d), "Choose a district");
const waybill = z
  .string()
  .trim()
  .max(60)
  .regex(/^[A-Za-z0-9-]*$/, "Letters, numbers and hyphens only");

export const statusInput = z.strictObject({
  id: objectId,
  to: z.enum(ORDER_STATUSES),
  note: text(500),
  waybill: waybill.default(""),
  /** Email the customer (only for the steps they hear about). */
  notify: z.boolean().default(true),
  /** Returned goods that can be sold again. */
  restock: z.boolean().default(false),
});

export const refundInput = z.strictObject({
  id: objectId,
  amount: rupees.pipe(z.number().min(1, "Enter the amount refunded")),
  note: requiredText(300, "Say how it was refunded (e.g. PayHere refund, bank transfer)"),
  notify: z.boolean().default(true),
});

export const noteInput = z.strictObject({
  id: objectId,
  body: requiredText(2000, "Write a note"),
  /** Shown on the customer's order page and emailed to them. */
  customer: z.boolean().default(false),
});

export const addressFields = {
  firstName: requiredText(60, "Enter the first name"),
  lastName: requiredText(60, "Enter the last name"),
  phone: phoneSchema,
  line1: requiredText(120, "Enter the street address"),
  line2: text(120),
  city: requiredText(60, "Enter the town or city"),
  district,
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, "Postal codes have 5 digits"),
  landmark: text(120),
};
export const addressInput = z.strictObject({ id: objectId, ...addressFields });

export const waybillInput = z.strictObject({ id: objectId, waybill });

export const printInput = z.strictObject({
  ids: z.array(objectId).min(1).max(200),
  width: z.enum(["80mm", "100mm", "a4"]),
  kind: z.enum(["invoice", "packing", "label"]).default("invoice"),
});

export const manualOrderInput = z.strictObject({
  email: emailSchema,
  ...addressFields,
  delivery: z.enum(["standard", "express"]),
  /** Blank = the district's normal rate. */
  deliveryFee: optionalRupees,
  discount: optionalRupees,
  discountLabel: text(80),
  payment: z.enum(["cod", "bank_transfer"]),
  /** The bank transfer has already arrived. */
  alreadyPaid: z.boolean().default(false),
  source: z.enum(["phone", "whatsapp", "manual"]),
  note: text(500),
  sendEmail: z.boolean().default(true),
  lines: z
    .array(z.strictObject({ variantId: objectId, qty: int(1, 20) }))
    .min(1, "Add at least one product")
    .max(40),
});
export type ManualOrderInput = z.input<typeof manualOrderInput>;
export type ManualOrderData = z.output<typeof manualOrderInput>;
