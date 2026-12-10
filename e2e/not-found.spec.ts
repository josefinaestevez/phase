import { localizedHref } from "@/lib/localized-href";
import { expect, test } from "./fixtures/providers";

for (const example of [
  { language: "en", locale: "en-US", title: "Page not found", home: "Back to home", transits: "Transits" },
  { language: "es", locale: "es-AR", title: "Página no encontrada", home: "Volver al inicio", transits: "Tránsitos" },
] as const) {
  test.describe(`Not found (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("shows a translated 404 with a way back home", async ({ page }) => {
      const response = await page.goto("/no-such-page");
      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle(`${example.title} · Phase`);
      await expect(page.getByRole("heading", { level: 1, name: example.title, exact: true })).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: example.transits, exact: true })).toBeVisible();

      await page.getByRole("link", { name: example.home, exact: true }).click();
      await expect(page).toHaveURL(localizedHref("/", example.language));
    });
  });
}
