import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    exclude: [...configDefaults.exclude, "e2e/**"],
    coverage: {
      provider: "v8",
      include: ["lib/**", "app/api/**"],
      reporter: ["text", "text-summary", "json-summary"],
      reportsDirectory: "coverage",
      reportOnFailure: true,
      thresholds: {
        // lib/ lines were at 88.08% when this was added (#30); 85 leaves headroom. Raise it over time.
        "lib/**": { lines: 85 },
      },
    },
  },
});
