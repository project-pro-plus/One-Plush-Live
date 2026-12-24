import { expect, test } from "@playwright/test";
import { acceptCookies, addToBag, fillAddress, staffSignIn } from "./helpers";

/** Places a guest cash-on-delivery order and returns its number. */
async function placeCodOrder(page: import("@playwright/test").Page) {
  await addToBag(page);
  await page.goto("/checkout");
  await fillAddress(page, { email: `e2e-cod-${Date.now()}@example.com`, first: "Cash", last: "Buyer" });
  await page
    .locator("main")
    .getByRole("radio", { name: /Cash on delivery/ })
    .check();
  await page
    .locator("main")
    .getByRole("checkbox", { name: /I agree to the/ })
    .check();
  await page.getByRole("button", { name: /Place order/ }).click();
  const label = page.getByText(/^Order OP-\d{4}-\d{6}$/);
  await expect(label).toBeVisible();
  return (await label.textContent())!.replace("Order ", "").trim();
}

test.describe.serial("admin", () => {
  let orderNumber = "";
  let orderUrl = "";

  test("staff change an order's status", async ({ page, context }) => {
    await acceptCookies(page);
    orderNumber = await placeCodOrder(page);
    await context.clearCookies();

    await staffSignIn(page);
    await page.goto(`/admin/orders?q=${orderNumber}`);
    await page.getByRole("link", { name: orderNumber }).first().click();
    await expect(page).toHaveURL(/\/admin\/orders\/[a-f0-9]{24}$/);
    orderUrl = page.url();

    await page.getByLabel("Move to").selectOption("packed");
    await page.getByRole("button", { name: "Update status" }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /Packed|updated|saved/i })
        .first(),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByText("Packed").first()).toBeVisible();
  });

  for (const width of ["80mm", "100mm"] as const) {
    test(`invoice prints at ${width}`, async ({ page }) => {
      await staffSignIn(page);
      const id = orderUrl.split("/").pop();
      await page.goto(`/admin/print/invoice/${id}?width=${width}`);
      await expect(page.getByText(orderNumber).first()).toBeVisible();
      const css = await page.locator("style").allTextContents();
      expect(css.join("\n")).toContain(`size: ${width} auto`);
      // The sheet is laid out at the paper width (1mm = 96/25.4 px).
      await page.emulateMedia({ media: "print" });
      const w = await page
        .locator(".sheet")
        .first()
        .evaluate((el) => el.getBoundingClientRect().width);
      expect(Math.abs(w - (parseInt(width) * 96) / 25.4)).toBeLessThan(8);
    });
  }
});
