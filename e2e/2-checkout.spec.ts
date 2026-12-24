import { expect, test } from "@playwright/test";
import { acceptCookies, addToBag, fillAddress } from "./helpers";

/**
 * Guest checkout with PayHere (sandbox). The browser is stopped at PayHere's door:
 * the request is caught and checked, so nothing is ever sent to PayHere.
 */
test("guest checkout hands over to PayHere with a signed request", async ({ page }) => {
  await acceptCookies(page);
  let posted = "";
  await page.route("https://sandbox.payhere.lk/**", async (route) => {
    posted = route.request().postData() ?? "";
    await route.fulfill({ status: 200, contentType: "text/html", body: "<h1>PayHere (stub)</h1>" });
  });
  await page.route("https://www.payhere.lk/**", (route) => route.abort());

  await addToBag(page);
  await page.goto("/checkout");
  await fillAddress(page, { email: `e2e-guest-${Date.now()}@example.com`, first: "Guest", last: "Buyer" });
  await page
    .locator("main")
    .getByRole("radio", { name: /PayHere/ })
    .check();
  await page
    .locator("main")
    .getByRole("checkbox", { name: /I agree to the/ })
    .check();
  await page.getByRole("button", { name: /Place order/ }).click();

  await expect(page.getByRole("heading", { name: "PayHere (stub)" })).toBeVisible();
  const f = new URLSearchParams(posted);
  expect(f.get("merchant_id")).toBe("1000000");
  expect(f.get("order_id")).toMatch(/^OP-\d{4}-\d{6}$/);
  expect(f.get("currency")).toBe("LKR");
  expect(Number(f.get("amount"))).toBeGreaterThan(0);
  expect(f.get("hash")).toMatch(/^[A-F0-9]{32}$/);
  expect(f.get("return_url")).toMatch(/^http:\/\/localhost:3100\/order\//);
  expect(f.get("notify_url")).toMatch(/\/api\/payhere\/notify$/);
});

test("an empty bag can't check out", async ({ page }) => {
  await acceptCookies(page);
  await page.goto("/checkout");
  await expect(page.getByText(/bag is empty/i).first()).toBeVisible();
});
