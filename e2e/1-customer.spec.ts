import { expect, test } from "@playwright/test";
import {
  acceptCookies,
  addToBag,
  codeFrom,
  customerSignIn,
  fillAddress,
  linkFrom,
  strongPassword,
  waitForMail,
} from "./helpers";

/** Register → confirm email → sign in with the emailed code → registered checkout with a code. */
test.describe.serial("customer account", () => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = strongPassword();

  test.beforeEach(async ({ page }) => acceptCookies(page));

  test("register, confirm the email, sign in with the emailed code", async ({ page }) => {
    const since = Date.now();
    await page.goto("/account/register");
    await page.locator("main").getByLabel("First name").fill("Test");
    await page.locator("main").getByLabel("Last name").fill("Shopper");
    await page.locator("main").getByLabel("Email").fill(email);
    await page.locator("main").getByLabel("Mobile number").fill("0771234567");
    await page.locator("main").getByLabel("Password", { exact: true }).fill(password);
    await page.locator("main").getByLabel("Confirm password").fill(password);
    await page
      .locator("main")
      .getByRole("checkbox", { name: /I agree to the/ })
      .check();
    await page.locator("main").getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("status").or(page.getByRole("alert")).first()).toContainText(/email/i);

    const confirm = await waitForMail(email, since, /Confirm your email/);
    await page.goto(linkFrom(confirm, "/verify-email?token="));
    // A button, not the link itself, confirms (so email scanners can't confirm by opening it).
    await page.locator("main").getByRole("button", { name: "Confirm my email" }).click();
    await expect(page.locator("main").getByRole("link", { name: "Sign in" })).toBeVisible();

    await customerSignIn(page, email, password);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("a wrong sign-in code is refused", async ({ page }) => {
    const since = Date.now();
    await page.goto("/account/login");
    await page.locator("main").getByLabel("Email").fill(email);
    await page.locator("main").getByLabel("Password", { exact: true }).fill(password);
    await page.locator("main").getByRole("button", { name: "Sign in" }).click();
    const real = codeFrom(await waitForMail(email, since, /sign-in code/));
    await page
      .locator("main")
      .getByLabel("6-digit code")
      .fill(real === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.locator("main").getByText("That code isn’t right")).toBeVisible();
    await expect(page.locator("main").getByLabel("6-digit code")).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/account\/verify/);
  });

  test("registered checkout with a discount code, cash on delivery", async ({ page }) => {
    await customerSignIn(page, email, password);
    await addToBag(page);
    await page.goto("/checkout");
    await fillAddress(page, { first: "Test", last: "Shopper" });
    await page.locator("main").getByLabel("Promo code").fill("E2E5");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(/E2E5/).first()).toBeVisible();
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await page
      .locator("main")
      .getByRole("checkbox", { name: /I agree to the/ })
      .check();
    await page.getByRole("button", { name: /Place order/ }).click();
    await expect(page).toHaveURL(/\/order\//);
    await expect(page.getByText(/^Order OP-\d{4}-\d{6}$/)).toBeVisible();
    await expect(page.getByText(/E2E5/).first()).toBeVisible();

    await page.goto("/account/orders");
    await expect(page.getByRole("link", { name: /OP-\d{4}-\d{6}/ }).first()).toBeVisible();
  });
});
