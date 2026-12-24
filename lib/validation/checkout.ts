import { z } from "zod";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { MAX_QTY } from "@/lib/cart/types";
import { emailSchema, passwordSchema, phoneSchema } from "@/lib/validation/auth";

/** Bag + checkout input. Used by the forms and checked again on the server. Client-safe. */

const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Unknown item");
const couponCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,40}$/, "Check the code and try again");
/** Free text for labels/invoices: control characters out, spaces collapsed, length capped. */
const line = (max: number) =>
  z
    .string()
    .transform((v) =>
      v
        .replace(/[\u0000-\u001f\u007f<>]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .pipe(z.string().max(max, `Use at most ${max} characters`));
const requiredLine = (max: number, message: string) => line(max).pipe(z.string().min(1, message));

export const cartOpSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("add"), variantId: objectId, qty: z.number().int().min(1).max(MAX_QTY) }),
  z.strictObject({ op: z.literal("set"), variantId: objectId, qty: z.number().int().min(0).max(MAX_QTY) }),
  z.strictObject({ op: z.literal("save"), variantId: objectId }),
  z.strictObject({ op: z.literal("restore"), variantId: objectId }),
  z.strictObject({ op: z.literal("unsave"), variantId: objectId }),
  z.strictObject({ op: z.literal("coupon"), code: couponCode.nullable() }),
  z.strictObject({ op: z.literal("gift"), wrap: z.boolean(), message: line(300) }),
  /** One-time move of a bag kept in the browser before Phase 5. */
  z.strictObject({
    op: z.literal("import"),
    items: z
      .array(
        z.strictObject({
          slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
          sku: z.string().max(40).optional(),
          qty: z.number().int().min(1).max(MAX_QTY),
        }),
      )
      .min(1)
      .max(40),
  }),
]);
export type CartOp = z.infer<typeof cartOpSchema>;

const district = z.string().refine((d) => DISTRICT_NAMES.includes(d), "Choose your district");

export const quoteSchema = z.strictObject({
  district: district.nullable(),
  delivery: z.enum(["standard", "express"]).default("standard"),
  payment: z.enum(["payhere", "cod", "bank_transfer"]).nullable().default(null),
});
export type QuoteInput = z.input<typeof quoteSchema>;

const personName = (label: string) =>
  requiredLine(60, `Enter your ${label}`).pipe(
    z.string().regex(/^[\p{L}\p{M}' .-]+$/u, `Use letters only in your ${label}`),
  );

export const checkoutSchema = z.strictObject({
  email: emailSchema,
  phone: phoneSchema,
  firstName: personName("first name"),
  lastName: personName("last name"),
  line1: requiredLine(120, "Enter your street address"),
  line2: line(120).default(""),
  city: requiredLine(60, "Enter your town or city"),
  district,
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, "Postal codes have 5 digits")
    .default(""),
  landmark: line(120).default(""),
  delivery: z.enum(["standard", "express"]),
  payment: z.enum(["payhere", "cod", "bank_transfer"], "Choose how you’d like to pay"),
  note: line(500).default(""),
  saveAddress: z.boolean().default(false),
  acceptTerms: z.literal(true, "Please accept the terms to place your order"),
  /** What the shopper saw. If the real total differs, nothing is ordered and the new total is shown. */
  expectedTotalCents: z.number().int().min(0),
  checkoutKey: z.uuid(),
  turnstileToken: z.string().max(4096).optional(),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

export const orderTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const orderAccountSchema = z
  .strictObject({
    token: orderTokenSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, "Please accept the terms and privacy policy"),
    turnstileToken: z.string().max(4096).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" });
export type OrderAccountInput = z.input<typeof orderAccountSchema>;

export const wishlistOpSchema = z.strictObject({
  op: z.enum(["add", "remove", "merge"]),
  slugs: z.array(z.string().regex(/^[a-z0-9-]{1,120}$/)).max(100),
});
