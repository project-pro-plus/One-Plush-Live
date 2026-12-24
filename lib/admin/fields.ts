import { z } from "zod";

/** Form building blocks for admin input (client-safe; checked again on the server). */
export const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Unknown item");
export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and single hyphens");
export const text = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim())
    .pipe(z.string().max(max, `Use at most ${max} characters`));
export const requiredText = (max: number, message = "Required") => text(max).pipe(z.string().min(1, message));
/** Rupees typed in a form → whole cents. */
export const rupees = z.coerce
  .number("Enter an amount")
  .min(0, "Can’t be negative")
  .max(100_000_000, "That amount is too large")
  .transform((v) => Math.round(v * 100));
export const optionalRupees = z.preprocess((v) => (v === "" || v == null ? null : v), rupees.nullable());
export const int = (min: number, max: number) => z.coerce.number().int("Whole numbers only").min(min).max(max);
export const optionalDate = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.coerce.date("Enter a date").nullable(),
);
export const href = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || /^\/(?!\/)/.test(v) || /^https:\/\//.test(v),
    "Use a site path like /offers or an https:// link",
  );
export const mediaAsset = z.strictObject({
  id: objectId.optional(),
  key: z.string().regex(/^[a-z0-9-]+\/[a-z0-9]+$/, "Unknown image"),
  slot: z.string().max(40),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  widths: z.array(z.number().int().positive()).max(12),
  blurDataURL: z.string().max(2000),
  alt: z.string().trim().max(200),
});
export type MediaInput = z.infer<typeof mediaAsset>;

/** What the forms send for an image → what the database stores. */
export const toImageRef = (a: MediaInput | null | undefined) =>
  a
    ? {
        media: a.id,
        key: a.key,
        slot: a.slot,
        width: a.width,
        height: a.height,
        widths: a.widths,
        blurDataURL: a.blurDataURL,
        alt: a.alt,
      }
    : undefined;

export const seoInput = z.strictObject({
  title: text(70).default(""),
  description: text(170).default(""),
  noindex: z.boolean().default(false),
});

/** "Dr. Jart+ Cicapair" → "dr-jart-cicapair" */
export function slugify(v: string): string {
  return v
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}
