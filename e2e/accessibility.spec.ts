import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

/** Runs axe on the current page and fails on serious or critical violations. */
async function expectNoSeriousViolations(page: Page, testInfo: TestInfo, label: string) {
  // The Next.js dev tools overlay only exists in development.
  const results = await new AxeBuilder({ page }).exclude("nextjs-portal").analyze();
  const blocking = results.violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""));
  if (blocking.length > 0) {
    await testInfo.attach(`axe-${label}.json`, {
      body: JSON.stringify(blocking, null, 2),
      contentType: "application/json",
    });
  }
  const summary = blocking.map(
    ({ id, impact, help, nodes }) =>
      `${impact} ${id}: ${help}\n${nodes.map((node) => `  ${node.target.join(" ")}`).join("\n")}`
  );
  expect(summary, `axe on ${label}`).toEqual([]);
}

for (const example of [
  {
    language: "en",
    locale: "en-US",
    home: "What's moving in your sky",
    transits: "Your transits for today",
    chart: "Your birth chart",
    transitResults: "Your natal positions",
    chartResults: "Planets and nodes",
    journal: "My journal",
    myData: "My data",
    addTime: "Add birth time",
    glossary: "Glossary",
    feedback: "Feedback",
    explain: "What this means",
  },
  {
    language: "es",
    locale: "es-AR",
    home: "Qué se mueve en tu cielo",
    transits: "Tus tránsitos de hoy",
    chart: "Tu carta natal",
    transitResults: "Tus posiciones natales",
    chartResults: "Planetas y nodos",
    journal: "Mi diario",
    myData: "Mis datos",
    addTime: "Añadir hora de nacimiento",
    glossary: "Glosario",
    feedback: "Comentarios",
    explain: "Qué significa esto",
  },
] as const) {
  test.describe(`Accessibility (${example.language})`, () => {
    test.use({ locale: example.locale });

    for (const { path, heading } of [
      { path: "/", heading: example.home },
      { path: "/journal", heading: example.journal },
      { path: "/my-data", heading: example.myData },
      { path: "/glossary", heading: example.glossary },
      { path: "/feedback", heading: example.feedback },
    ]) {
      test(`${path} renders its ${example.language} heading without serious axe violations`, async ({
        page,
      }, testInfo) => {
        const response = await page.goto(path);
        expect(response?.ok()).toBe(true);
        await expect(page.locator("html")).toHaveAttribute("lang", example.language);
        await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
        await expectNoSeriousViolations(page, testInfo, `${path} (${example.language})`);
      });
    }

    for (const { view, heading, result } of [
      { view: "transits", heading: example.transits, result: example.transitResults },
      { view: "chart", heading: example.chart, result: example.chartResults },
    ] as const) {
      test(`/${view} form and results have no serious axe violations`, async ({ page }, testInfo) => {
        const response = await page.goto(`/${view}`);
        expect(response?.ok()).toBe(true);
        await expect(page.locator("html")).toHaveAttribute("lang", example.language);
        await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
        const readings = new ReadingsPage(page, example.language);
        await readings.waitForHydration();
        await expectNoSeriousViolations(page, testInfo, `/${view} form (${example.language})`);

        await readings.fillBirthDetails();
        await readings.submit(view);
        await expect(page.getByRole("heading", { name: result, exact: true })).toBeVisible();
        await expectNoSeriousViolations(page, testInfo, `/${view} results (${example.language})`);

        // With every "What this means" open, so its text and glossary links are checked too.
        const toggles = page.locator("summary").filter({ hasText: example.explain });
        for (const toggle of await toggles.all()) await toggle.click();
        await expect(page.locator("details[open]")).toHaveCount(await toggles.count());
        await expectNoSeriousViolations(
          page,
          testInfo,
          `/${view} results with explanations open (${example.language})`
        );
      });

      test(`/${view} results without a birth time, with its time field open, have no serious axe violations`, async ({
        page,
      }, testInfo) => {
        await page.goto(`/${view}`);
        const readings = new ReadingsPage(page, example.language);
        await readings.fillBirthDetails("1990-06-15", "");
        await readings.submit(view);
        await expect(page.getByRole("heading", { name: result, exact: true })).toBeVisible();
        await page.getByRole("button", { name: example.addTime, exact: true }).click();
        await expectNoSeriousViolations(page, testInfo, `/${view} results without a birth time (${example.language})`);
      });
    }
  });
}
