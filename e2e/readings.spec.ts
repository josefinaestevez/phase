import { expect, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

const transitsApi = "**/api/transits";
const chartApi = "**/api/chart";
const birthDetailsApi = "**/api/birth-details";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    transits: "Transits",
    chart: "Birth chart",
    natalPositions: "Your natal positions",
    planets: "Planets and nodes",
    transitError: "We couldn't calculate your transits. Please try again.",
    retry: "Try again",
    earlyDateError: "The birth date must be January 1, 1800 or later.",
    futureDateError: "The birth date can't be later than today at the birthplace.",
  },
  {
    language: "es",
    locale: "es-AR",
    transits: "Tránsitos",
    chart: "Carta natal",
    natalPositions: "Tus posiciones natales",
    planets: "Planetas y nodos",
    transitError: "No pudimos calcular tus tránsitos. Vuelve a intentar.",
    retry: "Volver a intentar",
    earlyDateError: "La fecha de nacimiento debe ser el 1 de enero de 1800 o posterior.",
    futureDateError: "La fecha de nacimiento no puede ser posterior a hoy en el lugar de nacimiento.",
  },
] as const) {
  test.describe(`Guest readings (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("submits birth details on Transits and shows results", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();

      const calculation = page.waitForResponse(transitsApi);
      await readings.submit("transits");
      const response = await calculation;

      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { provider: "ephemeris" } });
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
    });

    test("calculates the chart first, keeps it after a transits failure, and retries", async ({ page }) => {
      const transitRequests: string[] = [];
      const chartRequests: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (path === "/api/transits") transitRequests.push(request.method());
        if (path === "/api/chart") chartRequests.push(request.method());
      });
      // Only the first transit calculation fails; the retry reaches Next.js.
      await page.route(transitsApi, (route) => route.fulfill({
        status: 500,
        json: { error: "Simulated transit calculation failure." },
      }), { times: 1 });

      await page.goto("/chart");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      const chartCalculation = page.waitForResponse(chartApi);
      await readings.submit("chart");

      expect((await chartCalculation).status()).toBe(200);
      const planets = page.getByRole("heading", { name: example.planets, exact: true });
      await expect(planets).toBeVisible();
      expect(transitRequests).toEqual([]);
      // Strict Mode can start and abort an initial chart fetch in dev; use the
      // count once results are visible as the baseline for later navigation.
      const initialChartRequests = chartRequests.length;
      expect(initialChartRequests).toBeGreaterThan(0);

      const mainNav = page.getByRole("navigation");
      await mainNav.getByRole("link", { name: example.transits, exact: true }).click();
      await expect(page).toHaveURL("/transits");
      await expect(page.getByText(example.transitError, { exact: true })).toBeVisible();
      const retry = page.getByRole("button", { name: example.retry, exact: true });
      await expect(retry).toBeVisible();
      expect(transitRequests).toEqual(["POST"]);

      await mainNav.getByRole("link", { name: example.chart, exact: true }).click();
      await expect(page).toHaveURL("/chart");
      await expect(planets).toBeVisible();
      expect(chartRequests).toHaveLength(initialChartRequests);

      await mainNav.getByRole("link", { name: example.transits, exact: true }).click();
      await expect(page).toHaveURL("/transits");
      await retry.click();
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
      expect(transitRequests).toEqual(["POST", "POST"]);
      expect(chartRequests).toHaveLength(initialChartRequests);
    });

    test("highlights out-of-range dates and clears the error on edit", async ({ page }) => {
      const calculationRequests: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (path === "/api/transits" || path === "/api/chart") calculationRequests.push(path);
      });

      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails("1799-12-31");
      await readings.submit("transits");
      await expect(readings.birthDate).toHaveAttribute("aria-invalid", "true");
      await expect(readings.birthDate).toHaveAccessibleDescription(example.earlyDateError);

      // The server compares future dates with today's calendar date at the birthplace.
      await readings.birthDate.fill("2999-01-01");
      const rejection = page.waitForResponse(birthDetailsApi);
      await readings.submit("transits");
      const response = await rejection;

      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({ field: "birthDate", birthDateError: "future" });
      await expect(readings.birthDate).toHaveAttribute("aria-invalid", "true");
      await expect(readings.birthDate).toHaveAccessibleDescription(example.futureDateError);
      await expect(page.getByRole("alert").filter({ hasText: example.futureDateError })).toBeVisible();
      expect(calculationRequests).toEqual([]);

      await readings.birthDate.fill("1800-01-01");
      await expect(readings.birthDate).not.toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("alert").filter({ hasText: example.futureDateError })).toHaveCount(0);
      await readings.submit("transits");
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
    });
  });
}
