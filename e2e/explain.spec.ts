import { localizedHref } from "@/lib/localized-href";
import type { Page } from "@playwright/test";
import { expect, STUB_SUMMARY, stubExplanations, stubExplanationText, stubSummary, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";
import { translations } from "../lib/translations";

// Plain-words explanations (#23): the overviews are generated only when asked for, and every section
// has a static "What this means".
for (const example of [
  {
    language: "en",
    locale: "en-US",
    natalPositions: "Your natal positions",
    planets: "Planets and nodes",
    dayTitle: "Your day in plain words",
    chartTitle: "Your chart in plain words",
    chartUnavailable: "Couldn't put your chart into words right now. Try again in a minute.",
    retry: "Try again",
    explain: "What this means",
    what: "What it is.",
    why: "Why it matters.",
    // Explanations link terms to the glossary, so these stop short of the links.
    transitText: "This card is a",
    planetText: "This line shows where the",
    born: "when you were born",
    housesText: "Each row shows a house, the sign and degree where it starts",
    approximate: /^Marked ≈: this involves the/,
    personal: "What it may mean for you.",
    personalUnavailable: "Couldn't put this into words right now. Try again in a minute.",
    otherLanguage: "es",
    otherLanguageButton: "ES Español",
    otherPersonal: "Qué puede significar para ti.",
    languageButton: "EN English",
  },
  {
    language: "es",
    locale: "es-AR",
    natalPositions: "Tus posiciones natales",
    planets: "Planetas y nodos",
    dayTitle: "Tu día en palabras sencillas",
    chartTitle: "Tu carta en palabras sencillas",
    chartUnavailable: "No hemos podido poner tu carta en palabras. Inténtalo de nuevo en un minuto.",
    retry: "Volver a intentar",
    explain: "Qué significa esto",
    what: "Qué es.",
    why: "Por qué importa.",
    transitText: "Esta tarjeta muestra un",
    planetText: "Esta línea muestra dónde estaba",
    born: "cuando naciste",
    housesText: "Cada fila muestra una casa, el signo y el grado donde empieza",
    approximate: /^Marcado con ≈: involucra la/,
    personal: "Qué puede significar para ti.",
    personalUnavailable: "No hemos podido poner esto en palabras. Inténtalo de nuevo en un minuto.",
    otherLanguage: "en",
    otherLanguageButton: "EN English",
    otherPersonal: "What it may mean for you.",
    languageButton: "ES Español",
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

    test("explains the day only after the reader opens it, with the AI note in a footnote", async ({ page }) => {
      const requests = await stubSummary(page, "/api/summary");
      await showResults(page, "transits");

      const opener = page.getByRole("button", { name: example.dayTitle, exact: true });
      // The data-use warning is there before anything is sent.
      await expect(page.getByText(translations[example.language].summary.requestNote)).toBeVisible();
      // Give a stray automatic request time to show up before checking there was none.
      await page.waitForTimeout(500);
      expect(requests.bodies).toEqual([]);

      await opener.click();
      const summary = page.getByRole("region", { name: example.dayTitle, exact: true });
      await expect(summary).toContainText(STUB_SUMMARY.headline);
      await expect(opener).toBeHidden();
      expect(requests.bodies[0]).toMatchObject({ birthDate: "1990-06-15", language: example.language });
      // The note about AI text and what is sent to Gemini is at the bottom of the page.
      const { disclaimer, privacy } = translations[example.language].summary;
      await expect(page.getByText(`* ${disclaimer} ${privacy}`)).toBeVisible();
    });

    test("treats a summary in the wrong shape as a failure", async ({ page }) => {
      await page.route(
        (url) => url.pathname === "/api/summary",
        (route) => route.fulfill({ json: { headline: "No summary here" } })
      );
      await showResults(page, "transits");
      await page.getByRole("button", { name: example.dayTitle, exact: true }).click();
      await expect(page.getByRole("button", { name: example.retry, exact: true })).toBeFocused();
      await expect(page.getByText("No summary here")).toHaveCount(0);
    });

    test("describes the chart only after the reader asks, and offers a retry when it fails", async ({ page }) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/chart/summary") requests.push(request.method());
      });
      await showResults(page, "chart");

      const button = page.getByRole("button", { name: example.chartTitle, exact: true });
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
      await expect(page.getByRole("region", { name: example.chartTitle, exact: true })).toContainText(
        STUB_SUMMARY.headline
      );
    });

    test("opens and closes What this means on transit cards and the natal positions", async ({ page }) => {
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
      await expect(
        card.locator(`details[open] a[href^="${localizedHref("/glossary", example.language)}#"]`).first()
      ).toBeVisible();
      await toggle.click();
      await expect(text).toBeHidden();

      // Every card has its own, named for screen readers after the transit.
      const cards = await page.getByRole("article").count();
      await expect(page.locator("article summary").filter({ hasText: example.explain })).toHaveCount(cards);

      const positions = page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: example.natalPositions, exact: true }) });
      await positions.locator("summary").filter({ hasText: example.explain }).click();
      await expect(positions.locator("details[open]")).toContainText(example.what);
    });

    test("explains each part of the birth chart", async ({ page }) => {
      await showResults(page, "chart");

      // Wheel, ten planets, the nodes, the angles, the houses and the aspects.
      const toggles = page.locator("summary").filter({ hasText: example.explain });
      await expect(toggles).toHaveCount(15);

      const planets = page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: example.planets, exact: true }) });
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
      const planets = page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: example.planets, exact: true }) });
      const moon = planets.getByRole("listitem").nth(1);
      await moon.locator("summary").filter({ hasText: example.explain }).click();
      await expect(moon.getByText(example.approximate)).toBeVisible();

      // The Sun barely moves in half a day: no note.
      const sun = planets.getByRole("listitem").first();
      await sun.locator("summary").filter({ hasText: example.explain }).click();
      await expect(sun.locator("details[open]")).toBeVisible();
      await expect(sun.getByText(example.approximate)).toHaveCount(0);
    });

    test("loads a paragraph for this person the first time a section is opened, and only then", async ({ page }) => {
      const requests = await stubExplanations(page);
      await showResults(page, "transits");
      // Give a stray automatic request time to show up before checking there was none.
      await page.waitForTimeout(500);
      expect(requests.bodies).toEqual([]);

      const card = page.getByRole("article").first();
      const toggle = card.locator("summary").filter({ hasText: example.explain });
      await toggle.click();
      const panel = card.locator("details");
      await expect(panel.getByText(example.personal)).toBeVisible();
      expect(requests.bodies).toHaveLength(1);
      const [body] = requests.bodies;
      expect(body).toMatchObject({
        birthDate: "1990-06-15",
        language: example.language,
        forSelf: true,
        section: { kind: "transit" },
      });
      await expect(panel.getByText(stubExplanationText(body), { exact: true })).toBeVisible();

      // Closing and reopening shows the same paragraph without asking again.
      await toggle.click();
      await toggle.click();
      await expect(panel.getByText(stubExplanationText(body), { exact: true })).toBeVisible();
      await page.waitForTimeout(500);
      expect(requests.bodies).toHaveLength(1);

      // Each section asks for its own.
      const positions = page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: example.natalPositions, exact: true }) });
      await positions.locator("summary").filter({ hasText: example.explain }).click();
      await expect(
        positions.getByText(stubExplanationText({ section: { kind: "natalPositions" }, language: example.language }), {
          exact: true,
        })
      ).toBeVisible();
      expect(requests.bodies).toHaveLength(2);
    });

    test("shows each section's paragraph in the language on screen", async ({ page }) => {
      const requests = await stubExplanations(page);
      await showResults(page, "chart");
      // Found by its id, as its heading changes language.
      const sun = page.locator('section[aria-labelledby="chart-planets"]').getByRole("listitem").first();
      await sun.locator("summary").filter({ hasText: example.explain }).click();
      const section = { kind: "planet", planet: "Sun" };
      const own = stubExplanationText({ section, language: example.language });
      await expect(sun.getByText(own, { exact: true })).toBeVisible();
      expect(requests.bodies).toEqual([
        expect.objectContaining({ section, language: example.language, houseSystem: "placidus" }),
      ]);

      // The section is still open after switching: its paragraph comes in the new language. By
      // keyboard: in development the Next.js dev tools button can cover the footer's first button.
      await page.getByRole("button", { name: example.otherLanguageButton, exact: true }).press("Enter");
      const other = stubExplanationText({ section, language: example.otherLanguage });
      await expect(sun.getByText(other, { exact: true })).toBeVisible();
      await expect(sun.getByText(example.otherPersonal)).toBeVisible();
      expect(requests.bodies).toHaveLength(2);

      // Switching back shows the first one again, kept from before.
      await page.getByRole("button", { name: example.languageButton, exact: true }).press("Enter");
      await expect(sun.getByText(own, { exact: true })).toBeVisible();
      await page.waitForTimeout(500);
      expect(requests.bodies).toHaveLength(2);
    });

    test("offers a retry when a paragraph can't be written", async ({ page }) => {
      let failing = true;
      const requests = await stubExplanations(page, () => failing);
      await showResults(page, "chart");
      // The wheel's comes first.
      const wheel = page
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: example.explain }) })
        .first();
      await wheel.locator("summary").click();
      await expect(wheel.getByText(example.personalUnavailable, { exact: true })).toBeVisible();
      // The static explanation is still there.
      await expect(wheel.getByText(example.what, { exact: true })).toBeVisible();
      // A failure waits for the reader: no automatic retries.
      await page.waitForTimeout(500);
      expect(requests.bodies).toHaveLength(1);

      failing = false;
      await wheel.getByRole("button", { name: example.retry, exact: true }).click();
      await expect(
        wheel.getByText(stubExplanationText({ section: { kind: "wheel" }, language: example.language }), {
          exact: true,
        })
      ).toBeVisible();
      expect(requests.bodies).toHaveLength(2);
    });
  });
}
