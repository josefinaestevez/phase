import { localizedHref } from "@/lib/localized-href";
import { expect, STUB_SUMMARY, stubSummary, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    returnDate: /June 1[45], 2025/,
    chartTab: "Birth chart",
    title: "Your solar return",
    placeLabel: "Place of the solar return",
    year: "Year",
    changePlace: "Change place",
    useBirthplace: "Use the birthplace",
    birthplace: "(birthplace)",
    moment: "Moment of the return",
    planets: "Planets and nodes",
    chartTitle: "Your birth chart",
    summaryTitle: "Your year in plain words",
    disclaimer: "Written by an AI, inspired by your solar return.",
    compareTitle: "The year against the birth chart",
    biWheel: /Two-chart wheel: the birth chart inside/,
    focus: "The year's focus",
    focusText: /The Sun falls in the \d+(st|nd|rd|th) house of the solar return chart/,
    inNatalHouses: "In the birth chart's houses",
    returnAscendant: "Solar return Ascendant",
    crossAspects: "Aspects to the birth chart",
    crossAspect: /Year's \w+ .+ birth \w+/,
    noNatalHouses: "The birth chart's houses need a birth time",
    returnChart: "The solar return chart",
  },
  {
    language: "es",
    locale: "es-AR",
    returnDate: /1[45] de junio de 2025/,
    chartTab: "Carta natal",
    title: "Tu revolución solar",
    placeLabel: "Lugar de la revolución solar",
    year: "Año",
    changePlace: "Cambiar lugar",
    useBirthplace: "Usar el lugar de nacimiento",
    birthplace: "(lugar de nacimiento)",
    moment: "Momento del retorno",
    planets: "Planetas y nodos",
    chartTitle: "Tu carta natal",
    summaryTitle: "Tu año en palabras sencillas",
    disclaimer: "Escrito por una IA, inspirado en tu revolución solar.",
    compareTitle: "El año frente a la carta natal",
    biWheel: /Rueda doble: la carta natal dentro/,
    focus: "El foco del año",
    focusText: /El Sol cae en la casa \d+\.ª de la revolución solar/,
    inNatalHouses: "En las casas de la carta natal",
    returnAscendant: "Ascendente de la revolución solar",
    crossAspects: "Aspectos con la carta natal",
    crossAspect: /\S+ del año .+ \S+ natal/,
    noNatalHouses: "Las casas de la carta natal requieren una hora",
    returnChart: "La carta de la revolución solar",
  },
] as const) {
  test.describe(`Solar return (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("casts the return for the current year, then another year, at the birthplace", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");

      await expect(page.getByRole("heading", { level: 1, name: example.title })).toBeVisible();
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();
      await expect(page.getByText(example.birthplace)).toBeVisible();
      await expect(page.getByRole("heading", { name: example.planets })).toBeVisible();

      await page.getByLabel(example.year, { exact: true }).selectOption("2025");
      // 15 June 1990 at 14:30 in Paris: the return falls on or next to the birthday.
      await expect(page.getByText(example.returnDate)).toBeVisible();
      await expect(page.getByLabel(example.year, { exact: true })).toHaveValue("2025");
    });

    test("casts the return for another place, and back to the birthplace", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      const bodies: Record<string, unknown>[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/solar-return") bodies.push(request.postDataJSON());
      });
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();
      expect(bodies.at(-1)).not.toHaveProperty("returnLat");

      await page.getByRole("button", { name: example.changePlace }).click();
      await page.getByRole("combobox", { name: example.placeLabel }).fill("Paris");
      await readings.placeOption.click();
      await expect(page.getByText(example.birthplace)).toBeHidden();
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();
      expect(bodies.at(-1)).toMatchObject({ returnLat: 48.8566, returnLon: 2.3522 });

      await page.getByRole("button", { name: example.useBirthplace }).click();
      await expect(page.getByText(example.birthplace)).toBeVisible();
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();
      expect(bodies.at(-1)).not.toHaveProperty("returnLat");
    });

    test("describes the year only when asked, for the year and place shown", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      const requests = await stubSummary(page, "/api/solar-return/summary");
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");
      await expect(page.getByText(example.moment, { exact: true })).toBeVisible();
      await page.waitForTimeout(500);
      expect(requests.bodies).toEqual([]);

      await page.getByLabel(example.year, { exact: true }).selectOption("2025");
      await expect(page.getByText(example.returnDate)).toBeVisible();
      await page.getByRole("button", { name: example.summaryTitle, exact: true }).click();
      await expect(page.getByRole("region", { name: example.summaryTitle, exact: true })).toContainText(
        STUB_SUMMARY.headline
      );
      // Strict mode runs the dev effect twice, so count what was asked rather than expecting one.
      const asked = requests.bodies.length;
      expect(asked).toBeGreaterThan(0);
      expect(requests.bodies[0]).toMatchObject({ year: 2025, language: example.language, houseSystem: "placidus" });
      await expect(page.getByText(example.disclaimer, { exact: false })).toBeVisible();

      // Another year starts over with the button: nothing is generated until it is pressed.
      await page.getByLabel(example.year, { exact: true }).selectOption("2024");
      await expect(page.getByRole("button", { name: example.summaryTitle, exact: true })).toBeVisible();
      expect(requests.bodies).toHaveLength(asked);
    });

    test("reads the year against the birth chart", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");

      const compare = page.getByRole("region", { name: example.compareTitle });
      await expect(compare).toBeVisible();
      await expect(compare.getByRole("img", { name: example.biWheel })).toBeVisible();
      await expect(compare.getByRole("region", { name: example.focus })).toContainText(example.focusText);
      const houses = compare.getByRole("region", { name: example.inNatalHouses });
      await expect(houses).toContainText(example.returnAscendant);
      await expect(houses.getByRole("listitem")).toHaveCount(12);
      const aspects = compare.getByRole("region", { name: example.crossAspects });
      await expect(aspects.getByRole("listitem").first()).toContainText(example.crossAspect);
      await expect(page.getByRole("heading", { name: example.returnChart })).toBeVisible();
    });

    test("explains that the birth chart's houses need a birth time", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails("1990-06-15", "");
      await readings.submit("solarReturn");

      const compare = page.getByRole("region", { name: example.compareTitle });
      await expect(compare.getByRole("img", { name: example.biWheel })).toBeVisible();
      await expect(compare.getByRole("note")).toContainText(example.noNatalHouses);
    });

    test("keeps the details when moving to the birth chart tab", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");
      await expect(page.getByRole("heading", { level: 1, name: example.title })).toBeVisible();

      await page.getByRole("link", { name: example.chartTab, exact: true }).first().click();
      await expect(page).toHaveURL(localizedHref("/chart", example.language));
      await expect(page.getByRole("heading", { level: 1, name: example.chartTitle })).toBeVisible();
    });
  });
}

test("shows a retry when the solar return fails", async ({ page }) => {
  const readings = new ReadingsPage(page, "en");
  await page.route("**/api/solar-return", (route) => route.fulfill({ status: 500, json: { error: "x" } }));
  await page.goto("/solar-return");
  await readings.fillBirthDetails();
  await readings.submit("solarReturn");

  await expect(page.getByText("We couldn't calculate this solar return right now.")).toBeVisible();
  await page.unroute("**/api/solar-return");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
});
