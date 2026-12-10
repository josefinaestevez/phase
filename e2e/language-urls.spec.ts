import { expect, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

/** Waits until React has hydrated the footer's language buttons, so a key press isn't lost. */
async function languageButton(page: import("@playwright/test").Page, name: "EN English" | "ES Español") {
  await page.waitForFunction(() =>
    [...document.querySelectorAll("footer button")].some((button) =>
      Object.keys(button).some((key) => key.startsWith("__reactProps"))
    )
  );
  return page.getByRole("button", { name, exact: true });
}

test.describe("Spanish addresses", () => {
  test.use({ locale: "en-US" });

  test("/es/chart shows the birth chart in Spanish, with links to both languages", async ({ page }) => {
    const response = await page.goto("/es/chart");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/es\/chart$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { level: 1, name: "Tu carta natal" })).toBeVisible();

    const head = page.locator("head");
    const href = async (selector: string) => new URL((await head.locator(selector).getAttribute("href"))!).pathname;
    expect(await href('link[rel="canonical"]')).toBe("/es/chart");
    expect(await href('link[rel="alternate"][hreflang="es"]')).toBe("/es/chart");
    expect(await href('link[rel="alternate"][hreflang="en"]')).toBe("/chart");
    expect(await href('link[rel="alternate"][hreflang="x-default"]')).toBe("/chart");

    // The navigation stays in Spanish.
    const nav = page.getByRole("navigation", { name: "Principal" });
    await expect(nav.getByRole("link", { name: "Tránsitos", exact: true })).toHaveAttribute("href", "/es/transits");
    await expect(page.getByRole("link", { name: "Glosario", exact: true })).toHaveAttribute("href", "/es/glossary");
  });

  test("the English page stays in English for a visitor with no preference", async ({ page }) => {
    await page.goto("/chart");
    await expect(page).toHaveURL(/\/chart$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    const canonical = await page.locator('head link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname).toBe("/chart");
  });

  test("the language buttons move between /chart and /es/chart and keep the details entered", async ({ page }) => {
    await page.goto("/chart");
    const readings = new ReadingsPage(page, "en");
    await readings.waitForHydration();
    await readings.birthDate.fill("1990-05-15");

    await (await languageButton(page, "ES Español")).press("Enter");
    await expect(page).toHaveURL(/\/es\/chart$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { level: 1, name: "Tu carta natal" })).toBeVisible();
    await expect(new ReadingsPage(page, "es").birthDate).toHaveValue("1990-05-15");

    // The choice is saved: the English address now leads to the Spanish one.
    await page.goto("/chart");
    await expect(page).toHaveURL(/\/es\/chart$/);

    await (await languageButton(page, "EN English")).press("Enter");
    await expect(page).toHaveURL(/\/chart$/);
    await expect(page).not.toHaveURL(/\/es\//);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: "Your birth chart" })).toBeVisible();
  });

  test("Back after switching language shows each address in its own language", async ({ page }) => {
    await page.goto("/transits");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.goto("/chart");
    await (await languageButton(page, "ES Español")).press("Enter");
    await expect(page).toHaveURL(/\/es\/chart$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    // Spanish is now the saved choice, so the earlier English address ends up at its Spanish twin.
    await page.goBack();
    await expect(page).toHaveURL(/\/es\/transits$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Tránsitos|tránsitos/);
  });

  test("a page with one address keeps the language of the Spanish page it was opened from", async ({ page }) => {
    await page.goto("/es/chart");
    await page.getByRole("contentinfo").getByRole("link", { name: "Comentarios" }).click();
    await expect(page).toHaveURL(/\/feedback$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page).toHaveTitle(/Comentarios/);
  });

  test("old ?lang= links move to the page's address in that language", async ({ page, request }) => {
    const response = await request.get("/chart?lang=es", { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toMatch(/\/es\/chart$/);

    await page.goto("/glossary?lang=es");
    await expect(page).toHaveURL(/\/es\/glossary$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    await page.goto("/es/glossary?lang=en");
    await expect(page).toHaveURL(/\/glossary$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Spanish addresses for a Spanish browser", () => {
  test.use({ locale: "es-AR" });

  test("the English address leads to the Spanish one", async ({ page }) => {
    await page.goto("/transits");
    await expect(page).toHaveURL(/\/es\/transits$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
  });
});
