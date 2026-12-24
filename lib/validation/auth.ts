import { z } from "zod";

/**
 * Shared auth schemas — used by the forms (React Hook Form) and re-checked by
 * the server actions. Client-safe: no Node imports.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

/** Sri Lankan mobile, entered as 07XXXXXXXX (spaces and dashes are ignored). */
export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^07\d{8}$/, "Enter a mobile number like 07X XXX XXXX"));

export const PASSWORD_RULES = [
  { id: "length", label: "At least 10 characters", test: (p: string) => p.length >= 10 },
  { id: "lower", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "upper", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "number", label: "A number", test: (p: string) => /\d/.test(p) },
  { id: "symbol", label: "A symbol (e.g. ! @ # ?)", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

export const passwordSchema = z
  .string()
  .max(128, "Use at most 128 characters")
  .superRefine((p, ctx) => {
    const failed = PASSWORD_RULES.filter((r) => !r.test(p));
    if (failed.length)
      ctx.addIssue({
        code: "custom",
        message: `Password needs: ${failed.map((r) => r.label.toLowerCase()).join(", ")}`,
      });
  });

/** 0–4 strength score for the meter (rules met + a bonus for length). */
export function passwordStrength(p: string): number {
  if (!p) return 0;
  const met = PASSWORD_RULES.filter((r) => r.test(p)).length;
  const score =
    Math.floor((met / PASSWORD_RULES.length) * 3) + (p.length >= 14 && met === PASSWORD_RULES.length ? 1 : 0);
  return Math.min(4, score);
}

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter your ${label}`)
    .max(60, `${label[0].toUpperCase()}${label.slice(1)} is too long`)
    .regex(/^[\p{L}\p{M}' .-]+$/u, `Use letters only in your ${label}`);

export const registerSchema = z
  .strictObject({
    firstName: name("first name"),
    lastName: name("last name"),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, "Please accept the terms and privacy policy"),
    newsletter: z.boolean().default(false),
    turnstileToken: z.string().max(4096).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" });
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128),
  remember: z.boolean().default(false),
  turnstileToken: z.string().max(4096).optional(),
  next: z.string().max(300).optional(),
});
export type LoginInput = z.input<typeof loginSchema>;

export const emailOnlySchema = z.strictObject({
  email: emailSchema,
  turnstileToken: z.string().max(4096).optional(),
});
export type EmailOnlyInput = z.input<typeof emailOnlySchema>;

export const resetPasswordSchema = z
  .strictObject({
    token: z.string().min(20).max(200),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" });
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Enter your current password").max(128),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords don’t match" })
  .refine((d) => d.password !== d.currentPassword, { path: ["password"], message: "Choose a new password" });
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;

export const signInCodeSchema = z.strictObject({
  code: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code from the email")),
  next: z.string().max(300).optional(),
});
export type SignInCodeInput = z.input<typeof signInCodeSchema>;

/** Only same-site relative paths may be used as a post-login redirect (no open redirects). */
export function safeNextPath(next: string | undefined | null, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
