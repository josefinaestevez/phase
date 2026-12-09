import type { Page } from "@playwright/test";
import { expect, signInFirst, test } from "./fixtures";

/** Fails every read of `table` until the returned function is called. */
async function failReads(page: Page, table: "phase_profiles" | "phase_saved_readings") {
  const url = new RegExp(`/rest/v1/${table}\\?`);
  await page.route(url, (route) =>
    route.request().method() === "GET" ? route.fulfill({ status: 500, json: { message: "down" } }) : route.fallback()
  );
  return () => page.unroute(url);
}

for (const example of [
  {
    language: "en",
    locale: "en-US",
    retry: "Try again",
    journalTitle: "My journal",
    journalFailed: "The journal is unavailable right now.",
    readingFailed: "Couldn’t open this reading.",
    peopleFailed: "Couldn’t load your saved people.",
    people: "Saved people",
    whose: "Whose birth details?",
    submit: "Show my transits",
  },
  {
    language: "es",
    locale: "es-AR",
    retry: "Volver a intentar",
    journalTitle: "Mi diario",
    journalFailed: "El diario no está disponible en este momento.",
    readingFailed: "No hemos podido abrir esta lectura.",
    peopleFailed: "No hemos podido cargar tus personas guardadas.",
    people: "Personas guardadas",
    whose: "¿De quién son los datos de nacimiento?",
    submit: "Mostrar mis tránsitos",
  },
] as const) {
  test.describe(`Failed loads offer a retry (${example.language})`, () => {
    test.use({ locale: example.locale });

    test.beforeEach(async ({ page, account }) => {
      await signInFirst(page, account);
    });

    const retry = (page: Page) => page.getByRole("button", { name: example.retry, exact: true });

    test("the journal list", async ({ page, db }) => {
      await db.addReading(null);
      const restore = await failReads(page, "phase_saved_readings");
      await page.goto("/journal");
      await expect(page.getByText(example.journalFailed)).toBeVisible();

      await restore();
      await retry(page).click();
      await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1, name: example.journalTitle })).toBeFocused();
    });

    test("a saved reading", async ({ page, db }) => {
      const id = await db.addReading(null);
      const restore = await failReads(page, "phase_saved_readings");
      await page.goto(`/journal/${id}`);
      await expect(page.getByText(example.readingFailed)).toBeVisible();

      await restore();
      // The seeded row has no renderable reading, so it fails again: what matters is that it asked.
      const asked = page.waitForRequest(/\/rest\/v1\/phase_saved_readings\?/);
      await retry(page).click();
      await asked;
      await expect(page.getByRole("heading", { level: 1, name: example.journalTitle })).toBeFocused();
      await expect(page.getByText(example.readingFailed)).toBeVisible();
    });

    test("saved people on My data", async ({ page, db }) => {
      await db.addProfile({ name: "Bea", birth_date: "1985-03-02" });
      const restore = await failReads(page, "phase_profiles");
      await page.goto("/my-data");
      await expect(page.getByText(example.peopleFailed)).toBeVisible();

      await restore();
      await retry(page).click();
      await expect(page.getByText("Bea", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: example.people, exact: true })).toBeFocused();
    });

    test("saved people on the form, above it", async ({ page, db }) => {
      await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
      const restore = await failReads(page, "phase_profiles");
      await page.goto("/transits");
      const error = page.getByText(example.peopleFailed);
      await expect(error).toBeVisible();
      const submit = page.getByRole("button", { name: example.submit, exact: true });
      expect((await error.boundingBox())!.y).toBeLessThan((await submit.boundingBox())!.y);
      const date = page.locator("#birthDate");
      await date.fill("2000-01-01");

      await restore();
      await retry(page).click();
      await expect(page.getByRole("combobox", { name: example.whose, exact: true })).toBeVisible();
      await expect(error).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      // What was typed stays.
      await expect(date).toHaveValue("2000-01-01");
    });
  });
}
