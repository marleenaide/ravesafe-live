import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem("ravesave_welcome_seen", "1");
    sessionStorage.setItem("rs_splash_shown_v1", "1");
  });
});

test("explicit English choice survives navigation and reload on desktop and mobile", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByRole("heading", { name: "Einstellungen", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "English", exact: true }).first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("rs_language_v1"))).toBe("en");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();

  await page.goto("/chat");
  await page.getByRole("button", { name: "Start live voice conversation with Marleen" }).click();
  await expect(page.getByRole("heading", { name: "Live voice with Marleen" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start conversation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto("/notfall");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Emergency/i);
  await expect(page.locator("main")).toContainText("112");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your");
  await page.getByRole("button", { name: "Deutsch", exact: true }).first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Einstellungen", exact: true })).toBeVisible();
});

test("an English deep link restores English offline first aid", async ({ page, context }) => {
  await page.goto("/settings?lang=en");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  try {
    await page.goto("/offline.html", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText(/First aid/i);
    await expect(page.locator('a[href="tel:112"]')).toContainText("112");
    await expect(page.locator("body")).toContainText("100–120");
    await page.getByRole("button", { name: "Deutsch", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator("h1")).toContainText("Erste Hilfe");
  } finally {
    await context.setOffline(false);
  }
});
