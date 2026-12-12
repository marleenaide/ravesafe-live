import { randomUUID } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const remoteURL = process.env.RAVESAFE_E2E_URL;
if (!remoteURL) process.env.E2E_CONTROL ??= randomUUID();

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "line",
  use: {
    baseURL: remoteURL || "http://127.0.0.1:4173",
    trace: "off",
    screenshot: "only-on-failure",
    launchOptions: { executablePath: process.env.LOCAL_CHROMIUM },
  },
  webServer: remoteURL
    ? undefined
    : {
        command: "node tests/e2e/start-local.mjs",
        url: "http://127.0.0.1:4173/admin",
        reuseExistingServer: false,
        timeout: 120_000,
      },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 15"], browserName: "chromium" } },
  ],
});
