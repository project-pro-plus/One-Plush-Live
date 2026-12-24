import { describe, expect, it } from "vitest";
import { render } from "@react-email/components";
import { createElement } from "react";
import * as T from "@/emails/auth";

const where = { device: "Chrome on Windows", ip: "203.0.113.7", when: "21 Dec 2026, 4:00 pm" };
const cases = [
  [
    "VerifyEmail",
    createElement(T.VerifyEmail, { firstName: "Nadeesha", url: "https://oneplush.lk/verify-email?token=abc" }),
  ],
  ["AlreadyRegistered", createElement(T.AlreadyRegistered, { firstName: "Nadeesha" })],
  ["Welcome", createElement(T.Welcome, { firstName: "Nadeesha" })],
  [
    "PasswordReset",
    createElement(T.PasswordReset, {
      firstName: "Nadeesha",
      url: "https://oneplush.lk/account/reset-password?token=abc",
    }),
  ],
  ["PasswordChanged", createElement(T.PasswordChanged, { firstName: "Nadeesha", ...where })],
  ["NewDeviceLogin", createElement(T.NewDeviceLogin, { firstName: "Nadeesha", ...where })],
  ["AccountLocked", createElement(T.AccountLocked, { firstName: "Nadeesha", minutes: 15, ...where })],
  ["SignInCode", createElement(T.SignInCode, { firstName: "Nadeesha", code: "042917", minutes: 10, ...where })],
  [
    "NewsletterConfirm",
    createElement(T.NewsletterConfirm, { url: "https://oneplush.lk/newsletter/confirm?token=abc" }),
  ],
] as const;

describe("emails", () => {
  it.each(cases)("%s renders HTML and plain text", async (_name, el) => {
    const html = await render(el);
    const text = await render(el, { plainText: true });
    expect(html).toContain("<!DOCTYPE html");
    expect(html).toContain("077 757 7576");
    expect(text.length).toBeGreaterThan(80);
  });
  it("escapes user-controlled names (no HTML injection)", async () => {
    const html = await render(createElement(T.Welcome, { firstName: "<img src=x onerror=alert(1)>" }));
    expect(html).not.toContain("<img src=x");
  });
});
