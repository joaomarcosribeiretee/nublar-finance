import { defineConfig, devices } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

// Minimal .env loader: the QA agent has no dependency on the app's tooling.
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

const baseURL = process.env.QA_BASE_URL ?? "https://nublar-finance.jmribeirete.workers.dev";
const hasAccount = Boolean(process.env.QA_EMAIL && process.env.QA_PASSWORD);

export default defineConfig({
  testDir: "tests",
  // Render free tier sleeps; the first call can take over a minute.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "pt-BR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "warmup", testMatch: /warmup\.setup\.ts/ },
    {
      name: "login",
      testMatch: /auth\.setup\.ts/,
      dependencies: ["warmup"],
    },
    {
      name: "mobile",
      // iPhone viewport on Chromium: WebKit on Windows can't record video in paths with accents.
      use: {
        ...devices["iPhone 13"],
        browserName: "chromium",
        storageState: hasAccount ? ".auth/user.json" : undefined,
      },
      dependencies: hasAccount ? ["login"] : ["warmup"],
    },
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        storageState: hasAccount ? ".auth/user.json" : undefined,
      },
      dependencies: hasAccount ? ["login"] : ["warmup"],
    },
  ],
});
