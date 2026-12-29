import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

/** The dev server writes every email to .mail/*.json instead of sending it. */
type Mail = { to: string | string[]; subject: string; html: string; text?: string; at: string };
const OUTBOX = path.join(process.cwd(), ".mail");

/** Waits for the newest email to `to` sent after `since` and returns it. */
export async function waitForMail(to: string, since: number, match?: RegExp): Promise<Mail> {
  const until = Date.now() + 30_000;
  while (Date.now() < until) {
    const files = readdirSync(OUTBOX)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.join(OUTBOX, f))
      .filter((f) => statSync(f).mtimeMs >= since - 1000)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    for (const f of files) {
      const m = JSON.parse(readFileSync(f, "utf8")) as Mail;
      const rcpt = ([] as string[]).concat(m.to).join(",").toLowerCase();
      if (rcpt.includes(to.toLowerCase()) && (!match || match.test(m.subject))) return m;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email to ${to}${match ? ` matching ${match}` : ""}`);
}

export const codeFrom = (m: Mail) => {
  const c = (m.text ?? m.html.replace(/<[^>]+>/g, " ")).match(/\b(\d{6})\b/);
  if (!c) throw new Error(`No 6-digit code in "${m.subject}"`);
  return c[1];
};

export const linkFrom = (m: Mail, pathPart: string) => {
  const u = m.html.match(new RegExp(`https?://[^"'\\s<>]*${pathPart.replace(/[?]/g, "\\?")}[^"'\\s<>]*`));
  if (!u) throw new Error(`No ${pathPart} link in "${m.subject}"`);
  return new URL(u[0].replace(/&amp;/g, "&")).pathname + new URL(u[0].replace(/&amp;/g, "&")).search;
};

export const staff = (): { email: string; password: string } =>
  JSON.parse(readFileSync("e2e/.auth/staff.json", "utf8"));

/** A password that passes the strength rules and the breach check. */
export const strongPassword = () => `Op!${Math.random().toString(36).slice(2)}${Date.now().toString(36)}Z9`;

/** Dismisses the cookie banner so it can't cover buttons. */
export async function acceptCookies(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem("op_consent", JSON.stringify({ analytics: false, marketing: false, at: 1, v: 1 })),
  );
}

/** Customer sign-in: password, then the code emailed to them. */
export async function customerSignIn(page: Page, email: string, password: string) {
  const since = Date.now();
  await page.goto("/account/login");
  await page.locator("main").getByLabel("Email").fill(email);
  await page.locator("main").getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page
    .locator("main")
    .getByLabel("6-digit code")
    .fill(codeFrom(await waitForMail(email, since, /code/i)));
  await page.locator("main").getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/account\/?($|\?)/);
}

export async function staffSignIn(page: Page) {
  const s = staff();
  const since = Date.now();
  await page.goto("/admin/login");
  await page.getByLabel("Staff email").fill(s.email);
  await page.getByLabel("Password", { exact: true }).fill(s.password);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("6-digit code").fill(codeFrom(await waitForMail(s.email, since, /code/i)));
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);
}

export const PRODUCT = "/p/sol-de-janeiro-cheirosa-62-perfume-mist";

export async function addToBag(page: Page, href = PRODUCT) {
  await page.goto(href);
  await page.locator("main").getByRole("button", { name: "Add to bag" }).click();
  // Adding opens the bag panel.
  await expect(page.getByRole("dialog", { name: /Your bag \([1-9]\d*\)/ })).toBeVisible();
}

/** Fills the delivery details on /checkout. */
export async function fillAddress(page: Page, who: { email?: string; first: string; last: string }) {
  const m = page.locator("main");
  // The district list follows the province only once the page is live. Anything typed before that is lost.
  await expect(async () => {
    await m.getByLabel("Province").selectOption("Western");
    await m.getByLabel("District").selectOption("Colombo", { timeout: 1000 });
    await expect(m.getByLabel("Town or city").locator("option").nth(1)).toBeAttached({ timeout: 1000 });
  }).toPass();
  await m.getByLabel("Town or city").selectOption({ index: 1 });
  if (who.email) await m.getByLabel("Email").fill(who.email);
  await m.getByLabel("Mobile number").fill("0771234567");
  await m.getByLabel("First name").fill(who.first);
  await m.getByLabel("Last name").fill(who.last);
  await m.getByLabel("Street address").fill("12 Test Lane");
}
