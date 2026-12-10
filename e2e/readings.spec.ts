import { localizedHref } from "@/lib/localized-href";
import { READING_REQUEST_TIMEOUT_MS } from "../lib/reading-request";
import { expect, placeQuery, test } from "./fixtures/providers";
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
    transitLoading: "Calculating your planetary transits…",
    chartLoading: "Casting your birth chart...",
    transitError: "We couldn't calculate your transits. Please try again.",
    chartError: "We couldn't calculate your birth chart right now.",
    retry: "Try again",
    changeDetails: "Change details",
    formTitle: "Your transits for today",
    resultsTitle: /^Your transits for /,
    promptTitle: "A question for today",
    chartTitle: "Your birth chart",
    place: "Birth place",
    placeName: "Paris, Île-de-France, France",
    earlyDateError: "The birth date must be January 1, 1800 or later.",
    futureDateError: "The birth date can't be later than today at the birthplace.",
    noTime: {
      title: "No birth time, so a few results are approximate",
      houses: "The houses, the Ascendant (rising sign) and the Midheaven, which can’t be shown at all.",
      more: "Why the time matters, and where to find it",
      where: /birth certificate/,
      add: "Add birth time",
      time: "Birth time",
      recalculate: "Recalculate with this time",
      timeError: "Enter a time between 00:00 and 23:59.",
      mark: "approximate, depends on the birth time",
      badge: "Approximate",
      angles: "Rising sign and Midheaven",
    },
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
    transitError: "No hemos podido calcular tus tránsitos. Inténtalo de nuevo.",
    chartError: "No hemos podido calcular tu carta natal en este momento.",
    retry: "Volver a intentar",
    changeDetails: "Cambiar datos",
    formTitle: "Tus tránsitos de hoy",
    resultsTitle: /^Tus tránsitos del /,
    promptTitle: "Una pregunta para hoy",
    chartTitle: "Tu carta natal",
    place: "Lugar de nacimiento",
    placeName: "París, Isla de Francia, Francia",
    earlyDateError: "La fecha de nacimiento debe ser el 1 de enero de 1800 o posterior.",
    futureDateError: "La fecha de nacimiento no puede ser posterior a hoy en el lugar de nacimiento.",
    noTime: {
      title: "Sin hora de nacimiento, algunos resultados son aproximados",
      houses: "Las casas, el Ascendente (signo ascendente) y el Medio Cielo, que no se pueden mostrar.",
      more: "Por qué importa la hora y dónde encontrarla",
      where: /partida de nacimiento/,
      add: "Añadir hora de nacimiento",
      time: "Hora de nacimiento",
      recalculate: "Recalcular con esta hora",
      timeError: "Introduce una hora entre las 00:00 y las 23:59.",
      mark: "aproximado, depende de la hora de nacimiento",
      badge: "Aproximado",
      angles: "Ascendente y Medio Cielo",
    },
  },
] as const) {
  test.describe(`Guest readings (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("submits birth details on Transits and shows results", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      // Its asterisk is hidden from assistive tech, so the field itself says it's required.
      await expect(page.getByRole("combobox", { name: example.place, exact: true })).toHaveAttribute(
        "aria-required",
        "true"
      );

      const calculation = page.waitForResponse(transitsApi);
      await readings.submit("transits");
      const response = await calculation;

      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { transits: expect.any(Array) } });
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
      await page.route(
        transitsApi,
        (route) =>
          route.fulfill({
            status: 500,
            json: { error: "Simulated transit calculation failure." },
          }),
        { times: 1 }
      );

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
      await expect(page).toHaveURL(localizedHref("/transits", example.language));
      await expect(page.getByText(example.transitError, { exact: true })).toBeVisible();
      const retry = page.getByRole("button", { name: example.retry, exact: true });
      await expect(retry).toBeVisible();
      expect(transitRequests).toEqual(["POST"]);

      await mainNav.getByRole("link", { name: example.chart, exact: true }).click();
      await expect(page).toHaveURL(localizedHref("/chart", example.language));
      await expect(planets).toBeVisible();
      expect(chartRequests).toHaveLength(initialChartRequests);

      await mainNav.getByRole("link", { name: example.transits, exact: true }).click();
      await expect(page).toHaveURL(localizedHref("/transits", example.language));
      await retry.click();
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
      // Try again disappears with the error; focus stays in the transits section, not the page heading.
      await expect(page.locator(":focus")).toContainText(example.natalPositions);
      expect(transitRequests).toEqual(["POST", "POST"]);
      expect(chartRequests).toHaveLength(initialChartRequests);
    });

    for (const { view, api, loading, error, result } of [
      {
        view: "transits",
        api: transitsApi,
        loading: example.transitLoading,
        error: example.transitError,
        result: example.natalPositions,
      },
      {
        view: "chart",
        api: chartApi,
        loading: example.chartLoading,
        error: example.chartError,
        result: example.planets,
      },
    ] as const) {
      test(`times out a stalled ${view} request and retries`, async ({ page }) => {
        await page.goto(`/${view}`);
        const readings = new ReadingsPage(page, example.language);
        const birthDate = "1990-06-15";
        await readings.fillBirthDetails(birthDate);
        await page.clock.install();
        await page.route(api, () => {
          // Withhold the response so the calculator's deadline, not a network error, ends the wait.
        });

        const request = page.waitForRequest(api);
        await readings.submit(view);
        await request;
        const spinner = page.getByText(loading, { exact: true });
        await expect(spinner).toBeVisible();
        await page.clock.fastForward(READING_REQUEST_TIMEOUT_MS);

        await expect(page.getByText(error, { exact: true })).toBeVisible();
        await expect(spinner).toBeHidden();
        const changeDetails = page.getByRole("button", { name: example.changeDetails, exact: true });
        await expect(changeDetails).toBeVisible();

        await page.unroute(api);
        const calculation = page.waitForResponse(api);
        await page.getByRole("button", { name: example.retry, exact: true }).click();
        expect((await calculation).status()).toBe(200);
        await expect(page.getByRole("heading", { name: result, exact: true })).toBeVisible();

        await changeDetails.click();
        await expect(readings.birthDate).toHaveValue(birthDate);
      });
    }

    test("shows a question for today with the transits", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("transits");

      const prompt = page.getByRole("region", { name: example.promptTitle, exact: true });
      await expect(prompt).toBeVisible();
      await expect(prompt.getByText(/\?$/)).toBeVisible();
    });

    test("moves focus to the results after submitting, and to the form after Change details", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("transits");

      // The submit button disappears with the form, so focus goes to the results heading.
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: example.resultsTitle })).toBeFocused();

      await page.getByRole("button", { name: example.changeDetails, exact: true }).click();
      await expect(readings.birthDate).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: example.formTitle, exact: true })).toBeFocused();
    });

    test("moves focus to the chart heading after submitting on Birth chart", async ({ page }) => {
      await page.goto("/chart");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails();
      await readings.submit("chart");

      await expect(page.getByRole("heading", { name: example.planets, exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: example.chartTitle, exact: true })).toBeFocused();
    });

    test("explains a missing birth time on Transits and adds one in place", async ({ page }) => {
      const { noTime } = example;
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails("1990-06-15", "");
      await readings.submit("transits");
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();

      // One notice: what's less accurate and why, with the old note at the end left out.
      const notice = page.getByRole("region", { name: noTime.title, exact: true });
      await expect(notice).toBeVisible();
      await expect(notice).toContainText("13°");
      await expect(notice).not.toContainText(noTime.houses);
      await notice.getByText(noTime.more, { exact: true }).click();
      await expect(notice.getByText(noTime.where)).toBeVisible();
      // The natal Moon is marked, in words for screen readers too.
      await expect(page.getByText(noTime.mark, { exact: false }).first()).toBeAttached();

      // Add birth time opens a time field in place; Escape closes it and returns focus.
      const add = notice.getByRole("button", { name: noTime.add, exact: true });
      await add.click();
      const time = notice.getByRole("textbox", { name: noTime.time, exact: true });
      await expect(time).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(add).toBeFocused();
      await add.click();
      const recalculate = notice.getByRole("button", { name: noTime.recalculate, exact: true });
      await recalculate.click();
      await expect(notice.getByRole("alert")).toHaveText(noTime.timeError);
      await expect(time).toBeFocused();

      await time.fill("06:45");
      const calculation = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/transits");
      await recalculate.click();
      expect((await calculation).postDataJSON()).toMatchObject({
        birthDate: "1990-06-15",
        birthTime: "06:45",
        birthPlace: example.placeName,
      });
      await expect(page.getByRole("heading", { name: example.natalPositions, exact: true })).toBeVisible();
      await expect(notice).toHaveCount(0);
      await expect(page.getByText(noTime.mark, { exact: false })).toHaveCount(0);
      // The time field went away with the notice, so focus moves to the results heading.
      await expect(page.getByRole("heading", { level: 1, name: example.resultsTitle })).toBeFocused();

      // The other details were kept, and the form now has the time.
      await page.getByRole("button", { name: example.changeDetails, exact: true }).click();
      await expect(readings.birthDate).toHaveValue("1990-06-15");
      await expect(readings.birthTime).toHaveValue("06:45");
      await expect(readings.place).toHaveValue(example.placeName);
    });

    test("explains a missing birth time on Birth chart and adds one to show the houses", async ({ page }) => {
      const { noTime } = example;
      await page.goto("/chart");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails("1990-06-15", "");
      await readings.submit("chart");
      const planets = page.getByRole("region", { name: example.planets, exact: true });
      await expect(planets).toBeVisible();

      const notice = page.getByRole("region", { name: noTime.title, exact: true });
      await expect(notice).toContainText(noTime.houses);
      await expect(page.getByRole("heading", { name: noTime.angles, exact: true })).toHaveCount(0);
      // The badge on the Moon; the closed "Explain this" notes also mention it, so count what shows.
      await expect(planets.getByText(noTime.badge, { exact: false }).filter({ visible: true })).toHaveCount(1);

      await notice.getByRole("button", { name: noTime.add, exact: true }).click();
      await notice.getByRole("textbox", { name: noTime.time, exact: true }).fill("06:45");
      const calculation = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/chart" && response.request().postDataJSON()?.birthTime === "06:45"
      );
      await page.keyboard.press("Enter");
      expect((await calculation).status()).toBe(200);
      await expect(page.getByRole("heading", { name: noTime.angles, exact: true })).toBeVisible();
      await expect(notice).toHaveCount(0);
      await expect(planets.getByText(noTime.badge, { exact: false })).toHaveCount(0);
    });

    test("shows places as the reader types, without pressing Search", async ({ page }) => {
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.waitForHydration();
      await readings.place.fill(placeQuery);
      await expect(readings.placeOption).toBeVisible();
    });

    test("closes the list of places when focus leaves the search", async ({ page }) => {
      // Counted where the stub answers, so every search that reaches the network is included.
      let searches = 0;
      await page.route(
        (url) => url.pathname === "/api/geocode",
        async (route) => {
          searches += 1;
          await route.fallback();
        }
      );
      /** The number of searches once the network has been quiet, so a late one would be counted. */
      const settledSearches = async () => {
        await page.waitForLoadState("networkidle");
        return searches;
      };
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.waitForHydration();
      await readings.searchPlace();
      const places = page.getByRole("listbox");
      await expect(readings.placeOption).toBeVisible();
      expect(await settledSearches()).toBe(1);
      await expect(readings.place).toBeFocused();

      await page.keyboard.press("Tab");
      await expect(places).toBeHidden();
      await expect(readings.place).toHaveAttribute("aria-expanded", "false");

      // Back in the field the list returns with nothing highlighted; Enter highlights the first
      // place instead of searching again, and a second Enter picks it.
      await page.keyboard.press("Shift+Tab");
      await expect(readings.placeOption).toBeVisible();
      await expect(readings.placeOption).toHaveAttribute("aria-selected", "false");
      await page.keyboard.press("Enter");
      await expect(readings.placeOption).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Enter");
      await expect(places).toBeHidden();
      await expect(readings.place).toHaveValue(example.placeName);
      expect(await settledSearches()).toBe(1);

      // After Escape, Enter shows the same results again (first one highlighted) without searching.
      await readings.searchPlace();
      await expect(readings.placeOption).toBeVisible();
      expect(await settledSearches()).toBe(2);
      await readings.place.focus();
      await page.keyboard.press("Escape");
      await expect(places).toBeHidden();
      await page.keyboard.press("Enter");
      await expect(readings.placeOption).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Enter");
      await expect(readings.place).toHaveValue(example.placeName);
      expect(await settledSearches()).toBe(2);

      // After Escape, ArrowDown also reopens the results with the first one highlighted.
      await readings.searchPlace();
      await expect(readings.placeOption).toBeVisible();
      expect(await settledSearches()).toBe(3);
      await readings.place.focus();
      await page.keyboard.press("Escape");
      await expect(places).toBeHidden();
      await page.keyboard.press("ArrowDown");
      await expect(readings.placeOption).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Enter");
      await expect(readings.place).toHaveValue(example.placeName);
      expect(await settledSearches()).toBe(3);

      // Clicking another field closes the list; clicking a place still picks it.
      await readings.searchPlace();
      await expect(readings.placeOption).toBeVisible();
      await readings.birthTime.click();
      await expect(places).toBeHidden();
      await readings.place.focus();
      await expect(readings.placeOption).toBeVisible();
      await readings.placeOption.click();
      await expect(places).toBeHidden();
      await expect(readings.place).toHaveValue(example.placeName);
      expect(await settledSearches()).toBe(4);

      // Shift+Tab out of the search closes it too.
      await readings.searchPlace();
      await readings.place.focus();
      await expect(readings.placeOption).toBeVisible();
      await page.keyboard.press("Shift+Tab");
      await expect(places).toBeHidden();
    });

    test("asks for another place when the birthplace has no timezone", async ({ page }) => {
      const message =
        example.language === "en"
          ? "We couldn't find this place's timezone. Pick a nearby place, or leave the birth time blank."
          : "No hemos encontrado la zona horaria de este lugar. Elige un lugar cercano o deja la hora de nacimiento en blanco.";
      // No real place triggers this, so the check's answer is injected.
      await page.route(
        (url) => url.pathname === "/api/birth-details",
        (route) => route.fulfill({ status: 400, json: { field: "birthPlace", birthPlaceError: "noTimezone" } })
      );

      await page.goto("/chart");
      const readings = new ReadingsPage(page, example.language);
      await readings.fillBirthDetails("1990-05-04");
      await readings.birthTime.fill("10:30");
      await readings.submit("chart");
      await expect(readings.place).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();

      // Leaving the time blank is one of the ways out, so it clears the error.
      await readings.birthTime.fill("");
      await expect(readings.place).not.toHaveAttribute("aria-invalid", "true");
      await expect(page.getByRole("alert").filter({ hasText: message })).toHaveCount(0);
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

for (const example of [
  { language: "en", locale: "en-US", failed: "Place search failed. Please try again." },
  { language: "es", locale: "es-AR", failed: "No hemos podido buscar lugares. Inténtalo de nuevo." },
] as const) {
  test.describe(`Place search failures (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("gives up on a search that never answers", async ({ page }) => {
      await page.clock.install();
      let asked = false;
      // Never fulfilled.
      await page.route(
        (url) => url.pathname === "/api/geocode",
        () => {
          asked = true;
        }
      );
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.waitForHydration();
      await readings.searchPlace();
      await expect.poll(() => asked).toBe(true);

      await page.clock.fastForward(10_000);
      await expect(page.getByRole("status").filter({ hasText: example.failed })).toBeVisible();
    });

    test("reports an answer that isn't a list of places", async ({ page }) => {
      await page.route(
        (url) => url.pathname === "/api/geocode",
        (route) => route.fulfill({ json: [{ placeId: 1 }] })
      );
      await page.goto("/transits");
      const readings = new ReadingsPage(page, example.language);
      await readings.waitForHydration();
      await readings.searchPlace();
      await expect(page.getByRole("status").filter({ hasText: example.failed })).toBeVisible();
    });
  });
}
