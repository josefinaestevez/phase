import { expect, test } from "./fixtures";
import { ReadingsPage } from "../pages/readings";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    moment: "Moment of the return",
    save: "Save solar return",
    help: "Sign in or create an account to save this solar return to your journal.",
  },
  {
    language: "es",
    locale: "es-AR",
    moment: "Momento del retorno",
    save: "Guardar revolución solar",
    help: "Inicia sesión o crea una cuenta para guardar esta revolución solar en tu diario.",
  },
] as const) {
  test.describe(`Solar return, signed out (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("the Save button opens the sign-in window", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();

      await expect(page.getByText(example.help)).toBeVisible();
      await page.getByRole("button", { name: example.save, exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    });
  });
}
