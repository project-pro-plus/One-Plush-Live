import { expect, test } from "@playwright/test";
import { acceptCookies, staffSignIn } from "./helpers";

test("staff add a variant type, use it on a product, and shoppers choose from it", async ({ page }) => {
  test.setTimeout(240_000);
  const tag = Date.now().toString(36);
  const typeName = `Refill ${tag} (oz)`;
  const slug = `variant-test-${tag}`;
  const saved = page.getByRole("status").filter({ hasText: "Saved." });
  await acceptCookies(page);
  await staffSignIn(page);

  await page.goto("/admin/catalog/variant-attributes");
  const tabs = page.getByRole("navigation", { name: "Catalogue" }).getByRole("link");
  await expect(tabs).toHaveText(["Brands", "Categories", "Filter attributes", "Variant attributes", "Collections"]);
  for (const name of ["Color", "Size (ml)", "Size (g)", "Pack", "Scent"])
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();

  // A new type with two default values, then a third one added later.
  await page.getByRole("link", { name: "Add variant attribute" }).click();
  await page.getByLabel("Name", { exact: true }).fill(typeName);
  await page.getByLabel("Unit (optional)").fill("oz");
  await page.getByLabel("Value 1").fill("1");
  await page.getByLabel("Value 1").press("Enter");
  await page.getByLabel("Value 2").fill("2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/variant-attributes\/[a-f0-9]{24}$/);
  const typeUrl = page.url();
  // The form for the next one starts empty.
  await page.getByRole("link", { name: "Variant attributes", exact: true }).first().click();
  await page.getByRole("link", { name: "Add variant attribute" }).click();
  await expect(page.getByLabel("Name", { exact: true }).filter({ visible: true })).toHaveValue("");
  await page.goto(typeUrl);
  await expect(page.getByLabel("Value 2")).toHaveValue("2 oz");
  await page.getByRole("button", { name: "Add value" }).click();
  await page.getByLabel("Value 3").fill("Jumbo");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Value 3")).toHaveValue("Jumbo");

  // A product that uses it with the scent. One value is chosen, one is typed.
  await page.goto("/admin/products/new");
  await page.getByLabel("Name", { exact: true }).fill(`Variant test ${tag}`);
  await page.getByLabel("Web address").fill(slug);
  await page.getByLabel("Brand", { exact: true }).selectOption({ index: 1 });
  await page
    .getByRole("group", { name: /^Categories/ })
    .getByRole("checkbox")
    .first()
    .check();
  await page.getByLabel("Price (Rs.)", { exact: true }).first().fill("1000");
  const types = page.getByRole("group", { name: "Variant types" });
  await types.getByLabel(typeName).check();
  await types.getByLabel("Scent").check();
  await page.getByRole("button", { name: "Add variant" }).click();
  await page.getByLabel("SKU").nth(0).fill(`VT-${tag}-1`);
  await page.getByLabel("SKU").nth(1).fill(`VT-${tag}-2`);
  const size = page.getByRole("combobox", { name: typeName });
  const scent = page.getByRole("combobox", { name: "Scent" });
  await size.nth(0).click();
  await page.getByRole("option", { name: "1 oz" }).click();
  await scent.nth(0).fill("Rose");
  await size.nth(1).fill("7");
  await scent.nth(1).click();
  await expect(size.nth(1)).toHaveValue("7 oz");
  await page.getByLabel("Status", { exact: true }).selectOption("active");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.getByText("Choose or type a value")).toBeVisible();
  await scent.nth(1).fill("Sea salt");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/[a-f0-9]{24}$/);
  const productUrl = page.url();
  await page.getByRole("link", { name: "Products", exact: true }).last().click();
  await page.getByRole("link", { name: "Add product" }).click();
  await expect(page.getByLabel("Name", { exact: true }).filter({ visible: true })).toHaveValue("");
  await page.goto(productUrl);
  await expect(size.nth(1)).toHaveValue("7 oz");
  await expect(scent.nth(1)).toHaveValue("Sea salt");

  await page.goto(`/p/${slug}`);
  const main = page.locator("main");
  await expect(main.getByRole("button", { name: "1 oz" })).toHaveAttribute("aria-pressed", "true");
  await main.getByRole("button", { name: "Sea salt" }).click();
  await expect(main.getByRole("button", { name: "7 oz" })).toHaveAttribute("aria-pressed", "true");
  await main.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByRole("dialog", { name: /Your bag/ })).toContainText("Sea salt · 7 oz");

  // The sizes of the demo products are unchanged.
  await page.goto("/p/the-ordinary-niacinamide-10-zinc-1");
  await main.getByRole("button", { name: "60 ml" }).click();
  await expect(main.getByRole("button", { name: "60 ml" })).toHaveAttribute("aria-pressed", "true");

  // Editing a value warns, then changes the product. A value or type in use can't be removed.
  await page.goto(typeUrl);
  await expect(page.getByRole("note")).toContainText("the product variants that use it change too");
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove 1 oz" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Remove Jumbo" })).toBeEnabled();
  await page.getByLabel("Value 1").fill("1.5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The variants of 1 product were changed too.")).toBeVisible();
  await page.goto(`/p/${slug}`);
  await expect(main.getByRole("button", { name: "1.5 oz" })).toBeVisible();

  // Once no product uses it, it can be deleted.
  await page.goto(productUrl);
  // Retried: a click before the page is hydrated is undone.
  await expect(() => types.getByLabel(typeName).uncheck({ timeout: 2000 })).toPass();
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(saved).toBeVisible();
  await page.goto(typeUrl);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/variant-attributes$/);
  await expect(page.getByRole("link", { name: typeName })).toHaveCount(0);
});

test("a new filter attribute works on products and in the shop", async ({ page }) => {
  test.setTimeout(180_000);
  const tag = Date.now().toString(36);
  await acceptCookies(page);
  await staffSignIn(page);
  await page.goto("/admin/catalog/attributes/new");
  await page.getByLabel("Name", { exact: true }).fill(`Coverage ${tag}`);
  await page.getByLabel("Value 1").fill(`Sheer ${tag}`);
  await page.getByLabel("Value 1").press("Enter");
  await page.getByLabel("Value 2").fill(`Full ${tag}`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/catalog\/attributes\/[a-f0-9]{24}$/);
  const url = page.url();

  const products = ["fenty-beauty-pro-filtr-soft-matte-foundation", "charlotte-tilbury-hollywood-flawless-filter"];
  for (const [i, slug] of products.entries()) {
    await page.goto(`/admin/products?status=all&q=${slug}`);
    await page.locator("tbody").getByRole("link").first().click();
    await page
      .getByRole("group", { name: `Coverage ${tag}` })
      .getByLabel(i ? `Sheer ${tag}` : `Full ${tag}`)
      .check();
    await page.getByRole("button", { name: "Save product" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  }

  const main = page.locator("main");
  await page.goto("/c/makeup");
  await main.getByRole("button", { name: `Coverage ${tag}` }).click();
  await main.getByRole("checkbox", { name: `Full ${tag}` }).click({ force: true });
  await expect(page).toHaveURL(new RegExp(`coverage-${tag}=full-${tag}`));
  await expect(main.getByText("1 product", { exact: true })).toBeVisible();
  await page.goto(`/p/${products[0]}`);
  await expect(main.getByText(`Full ${tag}`)).toBeVisible();
  // Older links with the short names still filter.
  await page.goto("/shop?skin=sensitive");
  await expect(main.getByRole("list", { name: "Active filters" })).toContainText("Sensitive");

  await page.goto(url);
  await expect(page.getByRole("note")).toContainText("Used by 2 products");
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Remove Full ${tag}` })).toBeDisabled();
});
