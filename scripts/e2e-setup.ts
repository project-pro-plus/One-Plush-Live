/**
 * Prepares the browser-test database (oneplush_e2e ONLY — refuses any other):
 * clears rate limits, turns off the demo offers so prices are predictable, adds the
 * test code E2E5, and creates a test owner account with a fresh random password,
 * written to e2e/.auth/staff.json (git-ignored) for the tests to read.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import mongoose from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { hashPassword } from "@/lib/auth/password";
import { Coupon, Promotion } from "@/models/Commerce";
import { Setting } from "@/models/Content";
import { RateLimitHit } from "@/models/System";
import { User } from "@/models/User";

export const E2E_DB = "oneplush_e2e";

async function main() {
  if (process.env.MONGODB_DB !== E2E_DB) throw new Error(`Refusing to run: MONGODB_DB must be ${E2E_DB}.`);
  await connectDb();
  await RateLimitHit.deleteMany({});
  await Promotion.updateMany({}, { $set: { active: false } });
  await Setting.updateOne(
    { _id: "store" },
    { $set: { "payments.payhere.enabled": true, "payments.cod.enabled": true } },
  );
  await Coupon.updateOne(
    { code: "E2E5" },
    {
      $set: {
        code: "E2E5",
        description: "Browser-test code",
        type: "percent",
        value: 5,
        active: true,
        firstOrderOnly: false,
      },
      $unset: { endsAt: 1, usageLimit: 1, usageLimitPerCustomer: 1 },
    },
    { upsert: true },
  );
  const password = `E2e!${randomBytes(12).toString("base64url")}`;
  await User.findOneAndUpdate(
    { email: "e2e-owner@example.com" },
    {
      $set: {
        role: "super_admin",
        firstName: "Test",
        lastName: "Owner",
        passwordHash: await hashPassword(password),
        emailVerified: true,
        mustChangePassword: false,
        status: "active",
      },
      $unset: { lockUntil: 1, failedLogins: 1 },
    },
    { upsert: true },
  );
  mkdirSync("e2e/.auth", { recursive: true });
  writeFileSync("e2e/.auth/staff.json", JSON.stringify({ email: "e2e-owner@example.com", password }));
  await mongoose.disconnect();
  console.log("e2e database ready");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
