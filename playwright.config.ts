import { defineConfig, devices } from "@playwright/test";
import { SUMMARY_KEY_PLACEHOLDER } from "./e2e/fixtures/summary-key";

const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  // Signed-in flows need the local Supabase: playwright.auth.config.ts (npm run test:e2e:auth).
  testIgnore: "signed-in/**",
  forbidOnly: Boolean(process.env.CI),
  // Share one warmed Next.js server without competing to compile routes on the CI runner.
  workers: 1,
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "warmup", testMatch: "**/*.setup.ts" },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["warmup"] },
  ],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      // Not a real key: it only makes the server offer the plain-words summary buttons. Every summary
      // request is stubbed in the browser (e2e/fixtures/providers.ts), so none reaches Gemini.
      GEMINI_API_KEY: SUMMARY_KEY_PLACEHOLDER,
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      NEXT_PUBLIC_KOFI_URL: "https://ko-fi.com/e2e-dummy",
    },
  },
});
