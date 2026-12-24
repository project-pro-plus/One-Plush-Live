import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests. Uses the Microsoft Edge already installed on Windows (no browser
 * download). Runs against its own database (oneplush_e2e) — see scripts/e2e-server.mjs.
 *   npm run test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1, // one shared database; tests run one after another
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e/report" }]],
  outputDir: "e2e/results",
  use: {
    baseURL: "http://localhost:3100",
    channel: process.env.PW_CHANNEL || "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-LK",
    timezoneId: "Asia/Colombo",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Edge"], channel: process.env.PW_CHANNEL || "msedge" } },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL || "msedge" },
      testMatch: /a11y\.spec\.ts/,
    },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: "http://localhost:3100/robots.txt",
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
