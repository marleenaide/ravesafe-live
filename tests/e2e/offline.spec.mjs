import { expect, test } from "@playwright/test";

test("Notfallseite bleibt nach Hosting-/Netzausfall offline erreichbar", async ({
  page,
  context,
}) => {
  await page.goto("/");

  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    if (!registration.active) throw new Error("service worker not active");
  });

  // Eine Navigation nach Aktivierung stellt sicher, dass der Worker den Tab kontrolliert.
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // Notfallseite einmal online laden, damit HTML + gehashte Assets sicher im Cache liegen.
  await page.goto("/notfall");
  await expect(page.locator("body")).toContainText("112");

  try {
    await context.setOffline(true);
    await page.goto("/notfall", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText("112");
  } finally {
    await context.setOffline(false);
  }
});
