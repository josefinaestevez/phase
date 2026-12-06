import type { Page } from "@playwright/test";
import { expect, STUB_SUMMARY, stubSummary, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

// Plain-words explanations (#23): the overviews are generated only when asked for, and every section
// has a static "Explain this".
for (const example of [
  {
    language: "en",
    locale: "en-US",
    natalPositions: "Your natal positions",
    planets: "Planets and nodes",
    dayButton: "Explain my day in plain words",
    dayTitle: "Your day in plain words",
    chartButton: "Describe my chart in plain words",
    chartTitle: "Your chart in plain words",
    chartUnavailable: "Couldn't put your chart into words right now. Try again in a minute.",
    retry: "Try again",
    explain: "Explain this",
    what: "What it is.",
    why: "Why it matters.",
    // Explanations link terms to the glossary, so these stop short of the links.
    transitText: "This card is a",
    planetText: "This line shows where the",
    born: "when you were born",
    housesText: "Each row shows a house, the sign and degree where it starts",
    approximate: /^Marked ≈: without a birth time/,
  },
  {
    language: "es",
    locale: "es-AR",
    natalPositions: "Tus posiciones natales",
    planets: "Planetas y nodos",
    dayButton: "Explicar mi día en palabras sencillas",
    dayTitle: "Tu día en palabras sencillas",
    chartButton: "Describir mi carta en palabras sencillas",
    chartTitle: "Tu carta en palabras sencillas",
    chartUnavailable: "No pudimos poner tu carta en palabras. Vuelve a intentar en un minuto.",
    retry: "Volver a intentar",
    explain: "Explicar esto",
    what: "Qué es.",
    why: "Por qué importa.",
    transitText: "Esta tarjeta muestra un",
    planetText: "Esta línea muestra dónde estaba",
    born: "cuando naciste",
    housesText: "Cada fila muestra una casa, el signo y el grado donde empieza",
    approximate: /^Marcado con ≈: sin hora de nacimiento/,
  },
] as const) {
  test.describe(`Plain-words explanations (${example.language})`, () => {
    test.use({ locale: example.locale });

    async function showResults(page: Page, view: "transits" | "chart", time = "14:30") {
      await page.goto(`/${view}`);
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails("1990-06-15", time);
      await readings.submit(view);
      const heading = view === "transits" ? example.natalPositions : example.planets;
      await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    }

    test("explains the day only after the reader asks", async ({ page }) => {
      const requests = await stubSummary(page, "/api/summary");
      await showResults(page, "transits");

      const button = page.getByRole("button", { name: example.dayButton, exact: true });
      await expect(button).toBeVisible();
      // Give a stray automatic request time to show up before checking there was none.
      await page.waitForTimeout(500);
      expect(requests.bodies).toEqual([]);

      await button.click();
      const summary = page.getByRole("region", { name: example.dayTitle, exact: true });
      await expect(summary).toContainText(STUB_SUMMARY.headline);
      await expect(button).toBeHidden();
      expect(requests.bodies.length).toBeGreaterThan(0);
      expect(requests.bodies[0]).toMatchObject({ birthDate: "1990-06-15", language: example.language });
    });

    test("describes the chart only after the reader asks, and offers a retry when it fails", async ({ page }) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/chart/summary") requests.push(request.method());
      });
      await showResults(page, "chart");

      const button = page.getByRole("button", { name: example.chartButton, exact: true });
      await expect(button).toBeVisible();
      await page.waitForTimeout(500);
      expect(requests).toEqual([]);

      // The default stub answers 503: the failure is announced and focus moves to Try again.
      await button.click();
      await expect(page.getByText(example.chartUnavailable, { exact: true })).toBeVisible();
      const retry = page.getByRole("button", { name: example.retry, exact: true });
      await expect(retry).toBeFocused();
      expect(requests.length).toBeGreaterThan(0);

      await stubSummary(page, "/api/chart/summary");
      await retry.click();
      await expect(page.getByRole("region", { name: example.chartTitle, exact: true })).toContainText(STUB_SUMMARY.headline);
    });

    test("opens and closes Explain this on transit cards and the natal positions", async ({ page }) => {
      await showResults(page, "transits");

      const card = page.getByRole("article").first();
      const toggle = card.locator("summary").filter({ hasText: example.explain });
      await expect(toggle).toHaveCount(1);
      const text = card.getByText(example.transitText);
      await expect(text).toBeHidden();
      await toggle.click();
      await expect(text).toBeVisible();
      await expect(card.locator("details[open]")).toContainText(example.born);
      await expect(card.getByText(example.what, { exact: true })).toBeVisible();
      await expect(card.getByText(example.why, { exact: true })).toBeVisible();
      // Terms link to their glossary entries.
      await expect(card.locator('details[open] a[href^="/glossary#"]').first()).toBeVisible();
      await toggle.click();
      await expect(text).toBeHidden();

      // Every card has its own, named for screen readers after the transit.
      const cards = await page.getByRole("article").count();
      await expect(page.locator("article summary").filter({ hasText: example.explain })).toHaveCount(cards);

      const positions = page.locator("section").filter({ has: page.getByRole("heading", { name: example.natalPositions, exact: true }) });
      await positions.locator("summary").filter({ hasText: example.explain }).click();
      await expect(positions.locator("details[open]")).toContainText(example.what);
    });

    test("explains each part of the birth chart", async ({ page }) => {
      await showResults(page, "chart");

      // Wheel, ten planets, the nodes, the angles, the houses and the aspects.
      const toggles = page.locator("summary").filter({ hasText: example.explain });
      await expect(toggles).toHaveCount(15);

      const planets = page.locator("section").filter({ has: page.getByRole("heading", { name: example.planets, exact: true }) });
      const sun = planets.getByRole("listitem").first();
      await sun.locator("summary").filter({ hasText: example.explain }).click();
      await expect(sun.getByText(example.planetText)).toBeVisible();
      await expect(sun.locator("details[open]")).toContainText(example.born);

      const houses = page.getByText(example.housesText);
      await expect(houses).toBeHidden();
      await page.locator("details").filter({ has: houses }).locator("summary").click();
      await expect(houses).toBeVisible();
    });

    test("marks explanations that depend on a missing birth time", async ({ page }) => {
      await showResults(page, "chart", "");
      const planets = page.locator("section").filter({ has: page.getByRole("heading", { name: example.planets, exact: true }) });
      const moon = planets.getByRole("listitem").nth(1);
      await moon.locator("summary").filter({ hasText: example.explain }).click();
      await expect(moon.getByText(example.approximate)).toBeVisible();

      // The Sun barely moves in half a day: no note.
      const sun = planets.getByRole("listitem").first();
      await sun.locator("summary").filter({ hasText: example.explain }).click();
      await expect(sun.locator("details[open]")).toBeVisible();
      await expect(sun.getByText(example.approximate)).toHaveCount(0);
    });
  });
}
