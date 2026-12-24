/**
 * Server for the browser tests (npm run test:e2e): its own database, oneplush_e2e.
 * 1. seeds the demo catalogue (resetting stock and prices), 2. prepares test data,
 * 3. starts the dev server on http://localhost:3100.
 */
import { spawn, spawnSync } from "node:child_process";

const env = {
  ...process.env,
  MONGODB_DB: "oneplush_e2e",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3100",
  // Never create the real owner account in the test database.
  SEED_SUPERADMIN_EMAIL: "",
  SEED_SUPERADMIN_PASSWORD: "",
  // Made-up PayHere keys: the tests stop the browser before it reaches PayHere.
  PAYHERE_MODE: "sandbox",
  PAYHERE_MERCHANT_ID: "1000000",
  PAYHERE_MERCHANT_SECRET: "e2e-only",
  // Turnstile off for the test server (no keys = no challenge).
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
  TURNSTILE_SITE_KEY: "",
  TURNSTILE_SECRET_KEY: "",
  UPSTASH_REDIS_REST_URL: "",
  // Practice addresses (example.com) must never be really emailed: keep mail in .mail/.
  RESEND_API_KEY: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  UPSTASH_REDIS_REST_TOKEN: "",
  CRON_SECRET: "e2e-only",
};
const tsx = ["node_modules/tsx/dist/cli.mjs", "--conditions=react-server", "--env-file=.env"];
for (const args of [
  [...tsx, "scripts/seed.ts", "--update"],
  [...tsx, "scripts/e2e-setup.ts"],
]) {
  const r = spawnSync(process.execPath, args, { stdio: "inherit", env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3100"], { stdio: "inherit", env });
