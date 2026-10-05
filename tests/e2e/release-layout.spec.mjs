import { test, expect } from "@playwright/test";

test("legal notice exposes the provider and a working email link", async ({
  page,
}) => {
  await page.goto("/impressum");
  await expect(
    page.getByRole("heading", { name: "Impressum", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article address")).toContainText("Justin Spoden");
  await expect(page.locator("article address")).toContainText("Ruiferstraße 5");
  await expect(page.locator("article address")).toContainText(
    "52145 Herzogenrath",
  );
  await expect(
    page.locator('article a[href="mailto:Ravesafe.live@gmail.com"]'),
  ).toBeVisible();
});

test("mobile navigation stays at the viewport edge and legal links remain reachable", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile navigation only");
  await page.goto("/impressum");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation Mobile" });
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  expect(
    Math.abs(box.y + box.height - page.viewportSize().height),
  ).toBeLessThanOrEqual(1);
  const legal = page.locator('footer a[href="/impressum"]');
  await legal.scrollIntoViewIfNeeded();
  const legalBox = await legal.boundingBox();
  const navBox = await nav.boundingBox();
  expect(legalBox.y + legalBox.height).toBeLessThanOrEqual(navBox.y);
  await legal.click();
  await expect(page).toHaveURL(/\/impressum$/);
});
