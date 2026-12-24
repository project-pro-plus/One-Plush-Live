import { describe, expect, it } from "vitest";
import { can, permissionsFor, PERMISSIONS } from "@/lib/auth/rbac";
import { deriveToken, safeEqual, sha256 } from "@/lib/auth/crypto";
import { loginSchema, passwordStrength, registerSchema, safeNextPath, signInCodeSchema } from "@/lib/validation/auth";

describe("RBAC", () => {
  it("gives super admin everything and admin everything but staff management", () => {
    expect(PERMISSIONS.every((p) => can("super_admin", p))).toBe(true);
    expect(can("admin", "staff:manage")).toBe(false);
    expect(can("admin", "settings:edit")).toBe(true);
  });
  it("limits narrow roles", () => {
    expect(can("order_staff", "invoices:print")).toBe(true);
    expect(can("order_staff", "products:edit")).toBe(false);
    expect(can("inventory_staff", "orders:update")).toBe(false);
    expect(can("content_editor", "media:upload")).toBe(true);
    expect(can("content_editor", "orders:view")).toBe(false);
  });
  it("gives customers and unknown roles nothing", () => {
    expect(PERMISSIONS.some((p) => can("customer", p))).toBe(false);
    expect(can(undefined, "dashboard:view")).toBe(false);
    expect(can("__proto__", "dashboard:view")).toBe(false);
    expect(permissionsFor("manager")).not.toContain("staff:manage");
  });
});

describe("crypto", () => {
  it("derives keyed tokens that differ by purpose and value", () => {
    expect(deriveToken("a", "1")).toBe(deriveToken("a", "1"));
    expect(deriveToken("a", "1")).not.toBe(deriveToken("b", "1"));
    expect(safeEqual(deriveToken("a", "1"), deriveToken("a", "2"))).toBe(false);
  });
  it("hashes deterministically", () => {
    expect(sha256("x")).toHaveLength(64);
    expect(sha256("x")).toBe(sha256("x"));
  });
});

describe("sign-in code format", () => {
  it("accepts six digits, with or without a space, and nothing else", () => {
    expect(signInCodeSchema.parse({ code: "012 345" }).code).toBe("012345");
    for (const code of ["12345", "1234567", "abcdef", "abcde-fghij"])
      expect(signInCodeSchema.safeParse({ code }).success).toBe(false);
  });
});

describe("validation", () => {
  const good = {
    firstName: "Nadeesha",
    lastName: "Perera",
    email: "  Nadeesha@Example.LK ",
    phone: "077 123 4567",
    password: "Lotus#Garden2026",
    confirmPassword: "Lotus#Garden2026",
    acceptTerms: true,
  };
  it("normalises email and phone", () => {
    const r = registerSchema.parse(good);
    expect(r.email).toBe("nadeesha@example.lk");
    expect(r.phone).toBe("0771234567");
    expect(r.newsletter).toBe(false);
  });
  it("enforces the password policy, matching confirmation, terms and phone format", () => {
    const fields = (o: object) => registerSchema.safeParse({ ...good, ...o }).error?.issues.map((i) => i.path[0]);
    expect(fields({ password: "password12", confirmPassword: "password12" })).toContain("password");
    expect(fields({ confirmPassword: "Other#Pass2026" })).toContain("confirmPassword");
    expect(fields({ acceptTerms: false })).toContain("acceptTerms");
    expect(fields({ phone: "0112345678" })).toContain("phone");
  });
  it("rejects unknown keys and operator objects (NoSQL injection)", () => {
    expect(loginSchema.safeParse({ email: "a@b.lk", password: "x", role: "super_admin" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: { $ne: null }, password: "x" }).success).toBe(false);
  });
  it("scores strength", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("Lotus#Garden2026")).toBe(4);
  });
  it("only allows local redirect targets", () => {
    expect(safeNextPath("/account/security", "/account")).toBe("/account/security");
    expect(safeNextPath("//evil.example", "/account")).toBe("/account");
    expect(safeNextPath("https://evil.example", "/account")).toBe("/account");
    expect(safeNextPath("/\\evil.example", "/account")).toBe("/account");
  });
});
