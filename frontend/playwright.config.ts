import { defineConfig } from "@playwright/test";

const isCi = process.env.CI === "true" || process.env.CI === "1";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: isCi ? 1 : undefined,
  reporter: "list",
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8081",
    browserName: "chromium",
    viewport: {
      width: 1280,
      height: 800,
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
