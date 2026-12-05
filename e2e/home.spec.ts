import { expect, test } from "@playwright/test";

for (const example of [
  { language: "en", locale: "en-US", hero: "What's moving in your sky", transits: "See my transits", chart: "See my birth chart" },
  { language: "es", locale: "es-AR", hero: "Qué se mueve en tu cielo", transits: "Ver mis tránsitos", chart: "Ver mi carta natal" },
] as const) {
  test.describe(`Guest home (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("shows the localized home page and both calculator links", async ({ page }) => {
      const response = await page.goto("/");

      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", example.language);
      await expect(page.getByRole("heading", { level: 1, name: example.hero })).toBeVisible();
      const transits = page.getByRole("link", { name: example.transits, exact: true });
      const chart = page.getByRole("link", { name: example.chart, exact: true });
      await expect(transits).toBeVisible();
      await expect(transits).toHaveAttribute("href", "/transits");
      await expect(chart).toBeVisible();
      await expect(chart).toHaveAttribute("href", "/chart");
    });
  });
}
