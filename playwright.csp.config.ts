import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const port = 3102;
const baseURL = `http://127.0.0.1:${port}`;

/**
 * e2e/csp.spec.ts against a production build (npm run test:e2e:csp). `next dev` relaxes the
 * Content-Security-Policy (eval, inline styles), so only a production server shows what the policy blocks.
 */
export default defineConfig({
  ...base,
  testMatch: "csp.spec.ts",
  use: { ...base.use, baseURL },
  // No warmup: the production server has nothing to compile.
  projects: base.projects
    ?.filter((project) => project.name === "chromium")
    .map((project) => ({ ...project, dependencies: [] })),
  webServer: {
    ...(Array.isArray(base.webServer) ? base.webServer[0] : base.webServer!),
    command: `npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    timeout: 300_000,
  },
});
