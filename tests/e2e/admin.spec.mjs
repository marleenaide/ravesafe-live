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
  await expect(page.locator("body")).toContainText("112");

  await page.goto("/chat");
  await expect(page.locator("body")).toContainText("Marleen 2.0");
  await expect(page.locator("body")).toContainText("Situationsabhängig");
});

test("authenticated admin smoke when dedicated device token is configured", async ({ page }) => {
  const token = process.env.RAVESAFE_E2E_DEVICE_TOKEN;
  test.skip(!token, "Dedicated revocable admin E2E token is not configured.");

  await page.goto(`/admin?dt=${encodeURIComponent(token)}`);
  await expect(page.getByRole("heading", { name: "RaveSafe Admin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Standard" })).toBeVisible();
  await expect(page.getByText("CEO Control Center")).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Profi" }).click();
  await expect(page.getByText("Profi-Modus · vollständige Kontrolle")).toBeVisible();
});
