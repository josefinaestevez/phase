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
  // Summaries are hidden today; keep any future UI calls off the live provider.
  await page.route((url) => ["/api/summary", "/api/chart/summary"].includes(url.pathname), (route) =>
    route.fulfill({ status: 503, json: { error: "Summary unavailable in this test." } }),
  );
}

export const test = base.extend<{ providers: void }>({
  providers: [async ({ page }, use) => {
    await mockProviders(page);
    await use();
  }, { auto: true }],
});

export { expect } from "@playwright/test";
