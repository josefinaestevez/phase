import { localizedHref } from "@/lib/localized-href";
import type { Page } from "@playwright/test";
import { expect, STUB_SUMMARY, stubExplanations, stubSummary, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

// The nonce-based Content-Security-Policy from proxy.ts (#162): every page gets a fresh nonce, and nothing the app
// loads or runs is blocked by it. `npm run test:e2e` runs it against `next dev`, whose policy also allows eval and
// inline styles; `npm run test:e2e:csp` runs it again against a production build, with the policy production serves.

/** Records every CSP violation in the page, from before its first script runs. */
async function watchViolations(page: Page) {
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = violations;
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective} blocked ${event.blockedURI || "inline"} (${event.sourceFile})`);
    });
  });
  const console: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) console.push(message.text());
  });
  return async () => {
    const violations = await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
    return [...violations, ...console];
  };
}

function nonceOf(policy: string | undefined) {
  return policy?.match(/'nonce-([^']+)'/)?.[1];
}

const pages = [
  "/",
  "/transits",
  "/chart",
  "/solar-return",
  "/synastry",
  "/glossary",
  "/feedback",
  "/journal",
  "/my-data",
];

for (const example of [
  {
    language: "en",
    locale: "en-US",
    planets: "Planets and nodes",
    chartTitle: "Your chart in plain words",
    transits: "Transits",
    natalPositions: "Your natal positions",
  },
  {
    language: "es",
    locale: "es-AR",
    planets: "Planetas y nodos",
    chartTitle: "Tu carta en palabras sencillas",
    transits: "Tránsitos",
    natalPositions: "Tus posiciones natales",
  },
] as const) {
  test.describe(`Content-Security-Policy (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("gives every page a fresh nonce and blocks nothing it loads", async ({ page }) => {
      const violations = await watchViolations(page);
      const nonces = new Set<string>();
      for (const path of [...pages, "/no-such-page", "/no-such-file.php"]) {
        const response = await page.goto(localizedHref(path, example.language));
        const policy = response?.headers()["content-security-policy"];
        const nonce = nonceOf(policy);
        expect(nonce, `${path} has a nonce`).toBeTruthy();
        expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
        nonces.add(nonce!);
        // Next.js puts this request's nonce on every script in the page it renders. Structured data isn't run.
        // The served HTML, parsed by the browser: the live page also holds scripts Next.js adds after loading.
        const scriptNonces = await page.evaluate(
          (html) => {
            const served = new DOMParser().parseFromString(html, "text/html");
            return Array.from(served.querySelectorAll("script:not([type='application/ld+json'])"), (script) =>
              script.getAttribute("nonce")
            );
          },
          await response!.text()
        );
        expect(scriptNonces.length).toBeGreaterThan(0);
        expect(new Set(scriptNonces), path).toEqual(new Set([nonce]));
        expect(await violations(), path).toEqual([]);
      }
      expect(nonces.size).toBe(pages.length + 2);
    });

    test("blocks nothing while casting a chart and explaining it", async ({ page }) => {
      const violations = await watchViolations(page);
      await stubSummary(page, "/api/chart/summary");
      await stubExplanations(page);
      await page.goto(localizedHref("/chart", example.language));
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("chart");
      await expect(page.getByRole("heading", { name: example.planets, exact: true })).toBeVisible();

      await page.getByRole("button", { name: example.chartTitle, exact: true }).click();
      await expect(page.getByRole("region", { name: example.chartTitle, exact: true })).toContainText(
        STUB_SUMMARY.headline
      );
      await page.locator("details summary").first().click();

      // Client-side navigation loads the next page's scripts without the nonce, and the transits keep the details.
      await page.getByRole("navigation").getByRole("link", { name: example.transits, exact: true }).click();
      await expect(page).toHaveURL(localizedHref("/transits", example.language));
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
      expect(await violations()).toEqual([]);
    });
  });
}

test("never lets an API response load anything", async ({ request }) => {
  const response = await request.post("/api/chart", { data: {} });
  expect(response.headers()["content-security-policy"]).toBe("default-src 'none'; frame-ancestors 'none'");
});
