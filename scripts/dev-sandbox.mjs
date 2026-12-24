/**
 * Dev server on a separate practice database, so test orders never touch the real one.
 *   MONGODB_DB=oneplush_sandbox npm run seed     (once, to fill it)
 *   node scripts/dev-sandbox.mjs                 (http://localhost:3006)
 */
import { spawn } from "node:child_process";

spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3006"], {
  stdio: "inherit",
  env: {
    ...process.env,
    MONGODB_DB: "oneplush_sandbox",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3006",
    // Made-up PayHere keys: the payment page opens, but nothing can really be charged.
    PAYHERE_MODE: "sandbox",
    PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID || "1000000",
    PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET || "practice-only",
    CRON_SECRET: "practice-only",
    // Practice addresses (example.com) must never be really emailed: keep mail in .mail/.
    RESEND_API_KEY: "",
    SMTP_USER: "",
    SMTP_PASS: "",
  },
});
