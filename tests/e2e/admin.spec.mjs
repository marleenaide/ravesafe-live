import { expect, test } from "@playwright/test";

test("admin surface is protected and renders", async ({ page }) => {
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/RaveSafe Admin/i);
  await expect(page.locator("body")).toContainText(/Prüfe Admin-Sitzung|Admin/);
  const robots = await page.locator('meta[name="robots"]').getAttribute("content");
  expect(robots).toContain("noindex");
});

test("critical public routes still render", async ({ page }) => {
  for (const route of ["/", "/notfall", "/chat"]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("body"), route).not.toBeEmpty();
  }
  await page.goto("/notfall");
  await expect(page.locator('a[href="tel:112"]').first()).toBeVisible();
});
