import { test as base, type Page } from "@playwright/test";
import type { GeocodeResult } from "@/app/api/geocode/route";

export const placeQuery = "Paris";
const places = {
  en: "Paris, Île-de-France, France",
  es: "París, Isla de Francia, Francia",
};

async function mockProviders(page: Page) {
  // Nominatim and Gemini are called server-side. Intercept the browser-facing
  // proxy routes, leaving Next.js pages and the calculation APIs real.
  await page.route((url) => url.pathname === "/api/geocode", async (route) => {
    const { searchParams } = new URL(route.request().url());
    const language = searchParams.get("language");
    const results: GeocodeResult[] =
      searchParams.get("q") === placeQuery && (language === "en" || language === "es")
        ? [{ placeId: 1, displayName: places[language], lat: 48.8566, lon: 2.3522 }]
        : [];
    await route.fulfill({ json: results });
  });
  // The summary routes never reach the server (or Gemini): unavailable unless a test stubs a summary.
  await page.route((url) => SUMMARY_PATHS.includes(url.pathname), (route) =>
    route.fulfill({ status: 503, json: { error: "Summary unavailable in this test." } }),
  );
}

export const SUMMARY_PATHS = ["/api/summary", "/api/chart/summary"];

export const STUB_SUMMARY = {
  headline: "A steady, reflective day",
  summary: "A stubbed summary for the browser tests.",
  themes: ["focus", "care"],
  gentle_suggestion: "Take a short walk.",
};

/**
 * Answers the summary route at `path` with STUB_SUMMARY and records every request to it, so a test
 * can check none is made before the reader asks.
 */
export async function stubSummary(page: Page, path: string): Promise<{ bodies: unknown[] }> {
  const requests = { bodies: [] as unknown[] };
  await page.route((url) => url.pathname === path, async (route) => {
    requests.bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: STUB_SUMMARY });
  });
  return requests;
}

export const test = base.extend<{ providers: void }>({
  providers: [async ({ page }, use) => {
    await mockProviders(page);
    await use();
  }, { auto: true }],
});

export { expect } from "@playwright/test";
