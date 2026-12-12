import { test, expect } from "@playwright/test";

const fixture = async (action, params = {}) => {
  const response = await fetch("http://127.0.0.1:54329/fixture", {
    method: "POST",
    headers: { authorization: "Bearer " + process.env.E2E_CONTROL },
    body: JSON.stringify({ action, ...params }),
  });
  if (!response.ok) throw new Error("Local fixture unavailable");
  return response.json();
};
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });
const signedOut = (page) => expect(page.getByText("Admin-Zugang für Rave Safe")).toBeVisible();
async function login(page, role) {
  const grant = await fixture("grant", { role });
  await page.addInitScript((token) => {
    if (location.pathname === "/admin" && !sessionStorage.getItem("grantUsed")) {
      sessionStorage.setItem("grantUsed", "1");
      history.replaceState(null, "", "/admin?dt=" + encodeURIComponent(token));
    }
  }, grant.token);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "RaveSafe Admin" })).toBeVisible({
    timeout: 20000,
  });
  await expect(
    page
      .getByText({ viewer: "Nur lesen", editor: "Redaktion", tech: "Technik", ceo: "CEO" }[role], {
        exact: true,
      })
      .first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/admin$/);
  expect(await page.evaluate(() => localStorage.getItem("ravesafe_admin_device_token"))).toBeNull();
  return grant;
}
async function pro(page) {
  page.once("dialog", (d) => d.accept());
  await button(page, "Profi").click();
  await page.getByText("Alle Werkzeuge", { exact: true }).click();
}
test.beforeEach(async ({ page, baseURL }) => {
  if (baseURL !== "http://127.0.0.1:4173" || process.env.RAVESAFE_E2E_URL)
    throw new Error("Local tests only");
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
  );
});
test.afterEach(async () => {
  await fixture("clear");
});
for (const action of ["revoke", "expire", "logout", "cookie expiry"])
  test(action, async ({ page, context }) => {
    const { id } = await login(page, "viewer");
    if (action === "logout") await button(page, "Abmelden").first().click();
    else if (action === "cookie expiry") {
      const cookies = await context.cookies();
      const cookie = cookies.find((c) => c.name === "rs_admin");
      expect(!!cookie).toBe(true);
      await context.addCookies([{ ...cookie, expires: Math.floor(Date.now() / 1000) - 1 }]);
    } else await fixture(action, { id });
    if (action === "expire" || action === "revoke")
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    else await page.reload();
    await signedOut(page);
  });
test("Standard tasks, confirmation, CEO access and step-up", async ({ page }) => {
  const { code } = await login(page, "ceo");
  await expect(page.getByText("Was möchtest du erledigen?")).toBeVisible();
  for (const [card, heading] of [
    [/Inhalt ändern.*Geführt ändern/, "RaveSafe Ops"],
    [/Zahlen ansehen/, "Statistik"],
    [/Einsendungen prüfen.*Einsendungen öffnen/, "Einsendungen"],
    ["Beiträge verwalten", "Beiträge"],
  ]) {
    if (card === "Beiträge verwalten")
      await page.getByText("Weitere Aufgaben", { exact: true }).click();
    await button(page, card).first().click();
    await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
    await button(page, "Übersicht").first().click({ timeout: 5000 });
  }
  page.once("dialog", (d) => d.dismiss());
  await button(page, "Profi").click();
  await expect(button(page, "Standard")).toHaveAttribute("aria-pressed", "true");
  await pro(page);
  await button(page, "Keys & Zugänge").click();
  await expect(button(page, "Link erstellen")).toBeVisible();
  const submit = button(page, /Sensible Aktionen für/);
  await page.getByLabel("Admin-Code bestätigen").fill("invalid");
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(page.getByText(/Bestätigung oder Aktion fehlgeschlagen/)).toBeVisible();
  await page.getByLabel("Admin-Code bestätigen").fill(code);
  await submit.click();
  await expect(page.getByText(/Sensible Aktionen bis/)).toBeVisible();
});
for (const role of ["viewer", "editor"])
  test(role + " content writes", async ({ page }) => {
    await login(page, role);
    await pro(page);
    await expect(button(page, "Keys & Zugänge")).toHaveCount(0);
    await expect(button(page, "Ops AutoFix")).toHaveCount(0);
    await button(page, "Alle Texte").click();
    await button(page, "Bearbeiten").first().click();
    await page.locator("textarea").first().fill("Lokaler Test");
    const save = button(page, "Speichern").first();
    if (role === "editor") await fixture("fail");
    const alert = page.waitForEvent("dialog", { timeout: 7000 });
    await save.click();
    const d = await alert;
    const message = d.message();
    await d.accept();
    expect(message.length).toBeGreaterThan(0);
    expect((await fixture("status")).write).toBeNull();
    if (role === "editor") {
      await save.click();
      await expect(save).toBeDisabled();
      await expect.poll(async () => (await fixture("status")).write).toBe("Lokaler Test");
    }
  });
test("tech can undo ops but cannot manage access", async ({ page }) => {
  await login(page, "tech");
  const undo = button(page, "Rückgängig").first();
  await expect(undo).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await undo.click();
  await expect.poll(async () => (await fixture("status")).write).toBe("vorher");
  await expect(undo).toHaveCount(0);
  await button(page, "Profi").click();
  await page.getByText("Alle Werkzeuge", { exact: true }).click();
  await expect(button(page, "Ops AutoFix")).toBeVisible();
  await expect(button(page, "Keys & Zugänge")).toHaveCount(0);
});
