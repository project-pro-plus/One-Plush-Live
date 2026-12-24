import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { acceptCookies, PRODUCT } from "./helpers";

/** Automated accessibility scan (WCAG 2.1 A/AA) of the main store pages. Fails on serious or critical problems. */
const PAGES = [
  "/",
  "/c/skincare",
  PRODUCT,
  "/brands",
  "/cart",
  "/checkout",
  "/account/login",
  "/account/register",
  "/track",
  "/about",
  "/contact",
  "/search?q=serum",
];

for (const path of PAGES) {
  test(`no serious accessibility problems: ${path}`, async ({ page }) => {
    await acceptCookies(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(
      bad.map(
        (v) =>
          `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
      ),
    ).toEqual([]);
  });
}

test("cookie banner is reachable and labelled", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("dialog", { name: "Your privacy" });
  await expect(banner).toBeVisible();
  const r = await new AxeBuilder({ page }).include("section[role=dialog]").analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
