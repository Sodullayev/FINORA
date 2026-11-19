import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 75_000,
  expect: { timeout: 10_000 },
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    channel: process.env.FINORA_E2E_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
