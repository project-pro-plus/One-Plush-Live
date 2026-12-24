import { z } from "zod";
import { emailSchema, phoneSchema } from "@/lib/validation/auth";

/** Account forms (client-safe; checked again on the server). */
export const profileInput = z.strictObject({
  firstName: z.string().trim().min(1, "Enter your first name").max(60),
  lastName: z.string().trim().min(1, "Enter your last name").max(60),
  phone: z.union([z.literal(""), phoneSchema]).default(""),
  marketingOptIn: z.boolean().default(false),
});
export type ProfileInput = z.input<typeof profileInput>;

export const emailChangeInput = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(200),
});
export const emailCodeInput = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
});
export const deletionInput = z.strictObject({
  password: z.string().min(1, "Enter your password").max(200),
  confirm: z.literal(true, "Tick the box to confirm"),
});

export const reviewInput = z.strictObject({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  rating: z.coerce.number().int().min(1, "Choose a star rating").max(5),
  title: z.string().trim().max(120).default(""),
  body: z.string().trim().min(20, "Tell us a little more (at least 20 characters)").max(3000),
});
export type ReviewInput = z.input<typeof reviewInput>;

export const alertInput = z.strictObject({
  variantId: z.string().regex(/^[a-f\d]{24}$/i),
  kind: z.enum(["restock", "price"]),
  email: z.union([z.literal(""), emailSchema]).default(""),
  turnstileToken: z.string().max(4096).optional(),
});

export const trackInput = z.strictObject({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^OP-\d{4}-\d{6}$/, "Order numbers look like OP-2026-000123"),
  contact: z.string().trim().min(3, "Enter the email or phone number used for the order").max(254),
});
