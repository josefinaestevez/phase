import { expect, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

const transitsApi = "**/api/transits";
const chartApi = "**/api/chart";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    transits: "Transits",
    chart: "Birth chart",
    natalPositions: "Your natal positions",
    planets: "Planets and nodes",
    transitLoading: "Calculating your planetary transits…",
    chartLoading: "Casting your birth chart...",
    transitError: "We couldn't calculate your transits. Please try again.",
    chartError: "We couldn't calculate your birth chart right now.",
    retry: "Try again",
    changeDetails: "Change details",
    dateError: "Enter a valid birth date with a year of 0100 or later.",
  },
  {
    language: "es",
    locale: "es-AR",
    transits: "Tránsitos",
    chart: "Carta natal",
    natalPositions: "Tus posiciones natales",
    planets: "Planetas y nodos",
    transitLoading: "Calculando tus tránsitos planetarios…",
    chartLoading: "Calculando tu carta natal…",
    transitError: "No pudimos calcular tus tránsitos. Vuelve a intentar.",
    chartError: "No pudimos calcular tu carta natal en este momento.",
    retry: "Volver a intentar",
    changeDetails: "Cambiar datos",
    dateError: "Ingresa una fecha de nacimiento válida con un año igual o posterior a 0100.",
  },
] as const) {
  test.describe(`Guest readings (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("submits birth details on Transits and shows results", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();

      const calculation = page.waitForResponse(transitsApi, { timeout: 60000 });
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
      const chartCalculation = page.waitForResponse(chartApi, { timeout: 60000 });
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

    for (const { view, api, loading, error, result } of [
      { view: "transits", api: transitsApi, loading: example.transitLoading, error: example.transitError, result: example.natalPositions },
      { view: "chart", api: chartApi, loading: example.chartLoading, error: example.chartError, result: example.planets },
    ] as const) {
      test(`times out a stalled ${view} request and retries`, async ({ page }) => {
        test.setTimeout(60000);
        let releaseHang!: () => void;
        const hang = new Promise<void>(resolve => { releaseHang = resolve; });
        await page.route(api, async () => {
          // Withhold the response so the calculator's deadline, not a network error, ends the wait.
          await hang;
        });

        await page.goto(`/${view}`);
        const readings = new ReadingsPage(page, example.language);
        const birthDate = "1990-06-15";
        await readings.fillBirthDetails(birthDate);
        await readings.submit(view);

        await expect(page.getByText(loading, { exact: true })).toBeVisible();

        // The client aborts after READING_REQUEST_TIMEOUT_MS; the error state shows.
        await expect(page.getByText(error, { exact: true })).toBeVisible({ timeout: 25000 });
        await expect(page.getByRole("button", { name: example.retry, exact: true })).toBeVisible();
        const changeDetails = page.getByRole("button", { name: example.changeDetails, exact: true });
        await expect(changeDetails).toBeVisible();

        // Remove the intercept so the retry reaches the real calculation API.
        await page.unroute(api);
        releaseHang();
        const calculation = page.waitForResponse(api, { timeout: 60000 });
        await page.getByRole("button", { name: example.retry, exact: true }).click();
        expect((await calculation).status()).toBe(200);
        await expect(page.getByRole("heading", { name: result, exact: true })).toBeVisible();

        await changeDetails.click();
        await expect(readings.birthDate).toHaveValue(birthDate);
      });
    }

    test("highlights the field rejected by the real API and clears the error on edit", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      // Chromium accepts this date, but the API requires a year of 0100 or later.
      await readings.fillBirthDetails("0099-06-15");
      await readings.submit("transits");

      // The API rejection surfaces as a form error; wait for the UI rather than the raw response.
      await expect(page.getByRole("alert").filter({ hasText: example.dateError })).toBeVisible({ timeout: 30000 });
      await expect(readings.birthDate).toHaveAttribute("aria-invalid", "true");
      await expect(readings.birthDate).toHaveAccessibleDescription(example.dateError);

      await readings.birthDate.fill("1990-06-15");
      await expect(readings.birthDate).not.toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("alert").filter({ hasText: example.dateError })).toHaveCount(0);
      await readings.submit("transits");
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
    });

    test("times out a hanging transits calculation and recovers on retry", async ({ page }) => {
      test.setTimeout(60000);
      let releaseHang!: () => void;
      const hang = new Promise<void>(resolve => { releaseHang = resolve; });
      await page.route(transitsApi, async (route) => {
        await hang;
        await route.fulfill({ status: 200, json: { data: { provider: "ephemeris" } } });
      });

      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("transits");

      // The client aborts after READING_REQUEST_TIMEOUT_MS; the error state shows.
      await expect(page.getByText(example.transitError, { exact: true })).toBeVisible({ timeout: 25000 });
      const retry = page.getByRole("button", { name: example.retry, exact: true });
      await expect(retry).toBeVisible();

      // Remove the intercept so the retry reaches the real calculation API.
      await page.unroute(transitsApi);
      releaseHang();
      await retry.click();
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
    });
  });
}
