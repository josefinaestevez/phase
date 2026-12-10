import { localizedHref } from "@/lib/localized-href";
import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

/** Types into the search until the count reacts: text typed before hydration is lost, so retry. */
async function search(field: Locator, status: Locator, query: string, expected: RegExp | string) {
  await expect(async () => {
    await field.fill(query);
    await expect(status).toHaveText(expected, { timeout: 1_000 });
  }).toPass();
}

for (const example of [
  {
    language: "en",
    locale: "en-US",
    title: "Glossary",
    search: "Search the glossary",
    orb: "Orb",
    sun: "Sun",
    groups: ["Planets", "Signs", "Houses", "Aspects", "Chart points", "Techniques"],
    orbQuery: "orb",
    matches: /^\d+ of \d+ terms? match(es)?$/,
    total: /^\d+ terms$/,
    noResults: "No terms match “xyzzy”. Try another word, or clear the search.",
    clear: "Clear search",
    footer: "Glossary",
    howToRead: "How to read this",
    open: "Open the glossary (opens in a new tab)",
    terms: "Words used here",
  },
  {
    language: "es",
    locale: "es-AR",
    title: "Glosario",
    search: "Buscar en el glosario",
    orb: "Orbe",
    sun: "Sol",
    groups: ["Planetas", "Signos", "Casas", "Aspectos", "Puntos de la carta", "Técnicas"],
    orbQuery: "orbe",
    matches: /^\d+ de \d+ términos coincid(e|en)$/,
    total: /^\d+ términos$/,
    noResults: "Ningún término coincide con «xyzzy». Prueba con otra palabra o borra la búsqueda.",
    clear: "Borrar búsqueda",
    footer: "Glosario",
    howToRead: "Cómo leer esto",
    open: "Abrir el glosario (se abre en una pestaña nueva)",
    terms: "Palabras de esta lectura",
  },
] as const) {
  test.describe(`Glossary (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("lists the terms by group and filters them with an announced count", async ({ page }) => {
      const response = await page.goto("/glossary");
      expect(response?.ok()).toBe(true);
      await expect(page).toHaveTitle(`${example.title} · Phase`);
      await expect(page.getByRole("heading", { level: 1, name: example.title, exact: true })).toBeVisible();
      for (const group of example.groups) {
        await expect(page.getByRole("heading", { level: 2, name: group, exact: true })).toBeVisible();
      }
      const status = page.getByRole("status");
      await expect(status).toHaveText(example.total);

      const field = page.getByRole("searchbox", { name: example.search });
      await search(field, status, example.orbQuery, example.matches);
      await expect(page.getByRole("heading", { level: 3, name: example.orb, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 3, name: example.sun, exact: true })).toHaveCount(0);

      await search(field, status, "xyzzy", example.noResults);
      await expect(page.getByRole("heading", { level: 3 })).toHaveCount(0);

      await page.getByRole("button", { name: example.clear, exact: true }).click();
      await expect(field).toHaveValue("");
      await expect(field).toBeFocused();
      await expect(status).toHaveText(example.total);
    });

    test("opens a term from a deep link", async ({ page }) => {
      await page.goto("/glossary#orb");
      const entry = page.locator("#orb");
      await expect(entry.getByRole("heading", { level: 3, name: example.orb, exact: true })).toBeVisible();
      await expect(entry).toBeInViewport();
    });

    test("is linked from the footer", async ({ page }) => {
      await page.goto("/");
      const link = page.getByRole("contentinfo").getByRole("link", { name: example.footer, exact: true });
      await expect(link).toHaveAttribute("href", localizedHref("/glossary", example.language));
    });

    test("links transit terms and “How to read this” to the glossary in a new tab", async ({ page, context }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("transits");

      await page.getByText(example.howToRead, { exact: true }).click();
      const open = page.getByRole("link", { name: example.open, exact: true });
      await expect(open).toHaveAttribute("href", localizedHref("/glossary", example.language));
      await expect(open).toHaveAttribute("target", "_blank");

      const card = page.getByRole("article").first();
      // The toggle also names its transit, visually hidden.
      await card.locator("summary").filter({ hasText: example.terms }).click();
      const orb = card.getByRole("link", { name: new RegExp(`^${example.orb} `, "i") });
      await expect(orb).toHaveAttribute("href", localizedHref("/glossary#orb", example.language));

      const [tab] = await Promise.all([context.waitForEvent("page"), orb.click()]);
      await tab.waitForLoadState();
      expect(new URL(tab.url()).pathname + new URL(tab.url()).hash).toBe(
        localizedHref("/glossary#orb", example.language)
      );
      await expect(tab.locator("#orb")).toBeInViewport();
      // The reading stays on screen in the original tab.
      await expect(card).toBeVisible();
    });
  });
}
