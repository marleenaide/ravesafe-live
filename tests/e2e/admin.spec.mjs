import { expect, test } from "@playwright/test";

const fixture = "http://127.0.0.1:54329";

async function createGrant(request, role = "viewer", extra = {}) {
  const response = await request.post(`${fixture}/__fixture/grant`, {
    data: { role, ...extra },
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
}

async function loginWithGrant(page, request, role = "viewer") {
  const grant = await createGrant(request, role);
  await page.goto(`/admin?dt=${encodeURIComponent(grant.token)}`);
  await expect(page.getByRole("heading", { name: "RaveSafe Admin", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  return grant;
}

async function openPro(page) {
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Profi", exact: true }).click();
  await expect(page.getByText("Profi-Modus · vollständige Kontrolle")).toBeVisible();
}

async function openTool(page, name) {
  const navigation = page.getByRole("navigation", { name: "Admin-Hauptnavigation" });
  await navigation.locator("summary").click();
  await navigation.getByRole("button", { name, exact: true }).first().click();
}

test("admin is protected without a session", async ({ page }) => {
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/RaveSafe Admin/i);
  await expect(page.getByRole("button", { name: "Abmelden", exact: true })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("critical public routes and actionable 112 path render", async ({ page }) => {
  for (const route of ["/", "/notfall", "/chat"]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("body"), route).not.toBeEmpty();
  }
  await page.goto("/notfall");
  await expect(page.locator('a[href="tel:112"]').first()).toBeVisible();
});

for (const [role, label] of [
  ["viewer", "Nur lesen"],
  ["editor", "Redaktion"],
  ["tech", "Technik"],
  ["ceo", "CEO"],
]) {
  test(`${role}: login, role gate, standard/pro and logout`, async ({ page, request }) => {
    const grant = await loginWithGrant(page, request, role);
    try {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
      await expect(page.getByText("Standardmodus · klare Aufgaben statt Technik")).toBeVisible();
      await openPro(page);

      const accessTools = page.getByText("Keys & Zugänge", { exact: true });
      if (role === "ceo") {
        expect(await accessTools.count()).toBeGreaterThan(0);
      } else {
        await expect(accessTools).toHaveCount(0);
      }

      const marleenNav = page.getByRole("button", { name: /^Marleen\b/ });
      if (role === "viewer" || role === "editor") {
        await expect(marleenNav).toHaveCount(0);
      } else {
        await expect(marleenNav.first()).toBeVisible();
      }

      await page.getByRole("button", { name: "Abmelden", exact: true }).click();
      await expect(page.getByRole("button", { name: "Abmelden", exact: true })).toHaveCount(0);
    } finally {
      await request.post(`${fixture}/__fixture/revoke`, { data: { id: grant.id } });
    }
  });
}

for (const action of ["revoke", "expire"]) {
  test(`device ${action} invalidates an already open admin UI`, async ({ page, request }) => {
    const grant = await loginWithGrant(page, request, "viewer");
    await request.post(`${fixture}/__fixture/${action}`, { data: { id: grant.id } });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("button", { name: "Abmelden", exact: true })).toHaveCount(0);
  });
}

test("expired device grant never creates an admin session", async ({ page, request }) => {
  const grant = await createGrant(request, "viewer", { expired: true });
  await page.goto(`/admin?dt=${encodeURIComponent(grant.token)}`);
  await expect(page.getByRole("button", { name: "Abmelden", exact: true })).toHaveCount(0);
});

test("viewer cannot write content even by using the rendered editor", async ({ page, request }) => {
  const grant = await loginWithGrant(page, request, "viewer");
  try {
    await openPro(page);
    await openTool(page, "Alle Texte");
    await expect(page.getByText("Testüberschrift", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Bearbeiten", exact: true }).first().click();
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toContain("Berechtigungen");
      await dialog.accept();
    });
    await page.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(page.getByText("Testüberschrift", { exact: true })).toBeVisible();
  } finally {
    await request.post(`${fixture}/__fixture/revoke`, { data: { id: grant.id } });
  }
});

test("editor can write editorial content but cannot enter operations", async ({
  page,
  request,
}) => {
  const grant = await loginWithGrant(page, request, "editor");
  try {
    await openPro(page);
    await openTool(page, "Alle Texte");
    await page.getByRole("button", { name: "Bearbeiten", exact: true }).first().click();
    const editor = page.locator("textarea").first();
    await editor.fill("Geänderte E2E-Überschrift");
    await page.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(page.getByText("Geänderte E2E-Überschrift", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Marleen\b/ })).toHaveCount(0);
  } finally {
    await request.post(`${fixture}/__fixture/revoke`, { data: { id: grant.id } });
  }
});

test("tech can access operations but not access management", async ({ page, request }) => {
  const grant = await loginWithGrant(page, request, "tech");
  try {
    await openPro(page);
    await expect(page.getByRole("button", { name: /^Marleen\b/ })).toBeVisible();
    await expect(page.getByText("Keys & Zugänge", { exact: true })).toHaveCount(0);
  } finally {
    await request.post(`${fixture}/__fixture/revoke`, { data: { id: grant.id } });
  }
});

test("CEO can step-up and reach access management", async ({ page, request }) => {
  const grant = await loginWithGrant(page, request, "ceo");
  try {
    await openPro(page);
    const codeResponse = await request.get(`${fixture}/__fixture/code`);
    const { code } = await codeResponse.json();
    await page.locator("summary", { hasText: "Sicherheit" }).first().click();
    await page.getByLabel("Aktueller Admin-Code").fill(code);
    await page.getByRole("button", { name: "Code bestätigen" }).click();
    await expect(page.getByRole("status")).toContainText("fünf Minuten");
    await openTool(page, "Keys & Zugänge");
    await expect(page.getByText("Gerätelinks (Dauer-Login)")).toBeVisible();
  } finally {
    await request.post(`${fixture}/__fixture/revoke`, { data: { id: grant.id } });
  }
});
