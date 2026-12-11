import { test as base, type Page } from "@playwright/test";
import type { GeocodeResult } from "@/app/api/geocode/route";

export const placeQuery = "Paris";
const places = {
  en: "Paris, Île-de-France, France",
  es: "París, Isla de Francia, Francia",
};

async function mockProviders(page: Page) {
  // Open-Meteo and Gemini are called server-side. Intercept the browser-facing
  // proxy routes, leaving Next.js pages and the calculation APIs real.
  await page.route(
    (url) => url.pathname === "/api/geocode",
    async (route) => {
      const { searchParams } = new URL(route.request().url());
      const language = searchParams.get("language");
      const results: GeocodeResult[] =
        searchParams.get("q") === placeQuery && (language === "en" || language === "es")
          ? [{ placeId: 1, displayName: places[language], lat: 48.8566, lon: 2.3522 }]
          : [];
      await route.fulfill({ json: results });
    }
  );
  // The Gemini routes (summaries and "Explain this" paragraphs) never reach the server (or Gemini):
  // unavailable unless a test stubs them.
  await page.route(
    (url) => AI_PATHS.includes(url.pathname),
    (route) => route.fulfill({ status: 503, json: { error: "Summary unavailable in this test." } })
  );
}

export const SUMMARY_PATHS = [
  "/api/summary",
  "/api/chart/summary",
  "/api/solar-return/summary",
  "/api/synastry/summary",
];
export const EXPLAIN_PATH = "/api/explain";
const AI_PATHS = [...SUMMARY_PATHS, EXPLAIN_PATH];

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
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      requests.bodies.push(route.request().postDataJSON());
      await route.fulfill({ json: STUB_SUMMARY });
    }
  );
  return requests;
}

/** The stubbed "Explain this" paragraph for a request: names its section and language, so tests can tell them apart. */
export function stubExplanationText(body: {
  section: { kind: string; id?: string; planet?: string };
  language: string;
}): string {
  const { kind, id, planet } = body.section;
  return `Stubbed paragraph for ${[kind, id ?? planet].filter(Boolean).join(" ")} (${body.language}).`;
}

type ExplainRequest = Parameters<typeof stubExplanationText>[0] & { forSelf: boolean; birthDate: string };

/**
 * Answers /api/explain with stubExplanationText and records every request, so a test can count them.
 * `fail` answers 503 instead while it returns true.
 */
export async function stubExplanations(page: Page, fail: (body: ExplainRequest) => boolean = () => false) {
  const requests = { bodies: [] as ExplainRequest[] };
  await page.route(
    (url) => url.pathname === EXPLAIN_PATH,
    async (route) => {
      const body = route.request().postDataJSON() as ExplainRequest;
      requests.bodies.push(body);
      if (fail(body)) return route.fulfill({ status: 503, json: { error: "Summary unavailable" } });
      await route.fulfill({ json: { paragraph: stubExplanationText(body) } });
    }
  );
  return requests;
}

export const test = base.extend<{ providers: void }>({
  providers: [
    async ({ page }, use) => {
      await mockProviders(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";
