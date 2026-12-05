import { defineConfig, devices } from "@playwright/test";
import { localSupabaseIfRunning } from "./e2e/signed-in/local-supabase";

// Signed-in flows against the local Supabase (`npm run supabase:start`), on their own dev server
// so the guest suite (playwright.config.ts, port 3100) keeps running without Supabase.
const port = 3101;
const baseURL = `http://127.0.0.1:${port}`;
// Not required just to list tests (e.g. editor test discovery); globalSetup stops a run without it.
const supabase = localSupabaseIfRunning();

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/signed-in/global-setup.ts",
  forbidOnly: Boolean(process.env.CI),
  // One warmed dev server, and one test account per worker.
  workers: 1,
  use: {
    baseURL,
    locale: "en-US",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "warmup", testMatch: "warmup.setup.ts" },
    { name: "signed-in", testMatch: "signed-in/**/*.spec.ts", use: { ...devices["Desktop Chrome"] }, dependencies: ["warmup"] },
  ],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      GEMINI_API_KEY: "",
      NEXT_PUBLIC_SUPABASE_URL: supabase?.url ?? "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabase?.publishableKey ?? "",
    },
  },
});
