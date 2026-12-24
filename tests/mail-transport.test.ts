import { afterEach, describe, expect, it, vi } from "vitest";
import { mailTransport } from "@/lib/email/transport";

describe("mailTransport", () => {
  afterEach(() => vi.unstubAllEnvs());
  const set = (e: Record<string, string>) => {
    for (const k of ["RESEND_API_KEY", "SMTP_USER", "SMTP_PASS"]) vi.stubEnv(k, e[k] ?? "");
  };

  it("uses the local outbox when nothing is set", () => {
    set({});
    expect(mailTransport()).toBe("outbox");
  });
  it("treats an all-x app password as not set yet", () => {
    set({ SMTP_USER: "sender@example.com", SMTP_PASS: "xxxxxxxxxxxxxxxx" });
    expect(mailTransport()).toBe("outbox");
    set({ SMTP_USER: "sender@example.com", SMTP_PASS: "xxxx xxxx xxxx xxxx" });
    expect(mailTransport()).toBe("outbox");
  });
  it("uses SMTP once a real app password is filled in", () => {
    set({ SMTP_USER: "sender@example.com", SMTP_PASS: "abcd efgh ijkl mnop" });
    expect(mailTransport()).toBe("smtp");
  });
  it("prefers Resend when both are set", () => {
    set({ RESEND_API_KEY: "re_test", SMTP_USER: "sender@example.com", SMTP_PASS: "abcdefghijklmnop" });
    expect(mailTransport()).toBe("resend");
  });
});
