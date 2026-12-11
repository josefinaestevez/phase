import { localizedHref } from "@/lib/localized-href";
import { expect, test } from "@playwright/test";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    hero: "What's moving in your sky",
    readings: {
      "/transits": "Your transits",
      "/chart": "Your birth chart",
      "/solar-return": "Your solar return",
      "/synastry": "Synastry",
    },
    readingsLabel: "Readings",
    languageButton: "EN English",
    otherLanguageButton: "ES Español",
    otherLanguage: "es",
    otherHero: "Qué se mueve en tu cielo",
  },
  {
    language: "es",
    locale: "es-AR",
    hero: "Qué se mueve en tu cielo",
    readings: {
      "/transits": "Tus tránsitos",
      "/chart": "Tu carta natal",
      "/solar-return": "Tu revolución solar",
      "/synastry": "Sinastría",
    },
    readingsLabel: "Lecturas",
    languageButton: "ES Español",
    otherLanguageButton: "EN English",
    otherLanguage: "en",
    otherHero: "What's moving in your sky",
  },
] as const) {
  test.describe(`Guest home (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("shows the localized home page and a card for each reading", async ({ page }) => {
      const response = await page.goto("/");

      expect(response?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", example.language);
      await expect(page.getByRole("heading", { level: 1, name: example.hero })).toBeVisible();
      const cards = page.getByRole("list", { name: example.readingsLabel }).getByRole("link");
      await expect(cards).toHaveCount(Object.keys(example.readings).length);
      for (const [path, name] of Object.entries(example.readings)) {
        const card = cards.filter({ has: page.getByText(name, { exact: true }) });
        await expect(card).toBeVisible();
        await expect(card).toHaveAccessibleName(name);
        await expect(card).toHaveAttribute("href", localizedHref(path, example.language));
      }
    });

    test("names the language buttons by their visible code and switches language", async ({ page }) => {
      await page.goto("/");
      const current = page.getByRole("button", { name: example.languageButton, exact: true });
      const other = page.getByRole("button", { name: example.otherLanguageButton, exact: true });
      await expect(current).toHaveAttribute("aria-pressed", "true");

      // A key press before hydration would be lost.
      await page.waitForFunction(
        (name) => {
          const button = [...document.querySelectorAll("footer button")].find((b) => b.textContent?.startsWith(name));
          return Boolean(button && Object.keys(button).some((key) => key.startsWith("__reactProps")));
        },
        example.otherLanguageButton.slice(0, 2)
      );
      // By keyboard: in development the Next.js dev tools button can cover the footer's first button.
      await other.press("Enter");
      await expect(page.locator("html")).toHaveAttribute("lang", example.otherLanguage);
      await expect(page.getByRole("heading", { level: 1, name: example.otherHero })).toBeVisible();
      await expect(other).toHaveAttribute("aria-pressed", "true");
    });
  });
}
