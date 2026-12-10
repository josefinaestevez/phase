import { afterEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "./site-url";

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it.each([
    ["preview", "https://branch.vercel.app"],
    ["production", "https://phase.example"],
  ])("uses the right host on %s", (env, url) => {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("VERCEL_URL", "branch.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "phase.example");
    expect(siteUrl()).toBe(url);
  });

  it("falls back to the production address outside Vercel", () => {
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    expect(siteUrl()).toBe("https://phase-sandy.vercel.app");
  });
});
