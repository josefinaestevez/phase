import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("sitemap", () => {
  it("lists every public page in both languages, each naming the other", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "phase.example");
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        "https://phase.example/",
        "https://phase.example/es",
        "https://phase.example/chart",
        "https://phase.example/es/chart",
        "https://phase.example/glossary",
        "https://phase.example/es/glossary",
      ])
    );
    expect(new Set(urls).size).toBe(urls.length);
    expect(entries.find((entry) => entry.url === "https://phase.example/es/chart")?.alternates).toEqual({
      languages: {
        en: "https://phase.example/chart",
        es: "https://phase.example/es/chart",
        "x-default": "https://phase.example/chart",
      },
    });
  });

  it("leaves out the private pages", () => {
    const paths = sitemap().map((entry) => new URL(entry.url).pathname);
    for (const path of ["/journal", "/my-data", "/feedback", "/es/journal"]) expect(paths).not.toContain(path);
  });
});
