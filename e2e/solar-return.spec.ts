import { expect, test } from "./fixtures/providers";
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

    test("keeps the details when moving to the birth chart tab", async ({ page }) => {
      const readings = new ReadingsPage(page, example.language);
      await page.goto("/solar-return");
      await readings.fillBirthDetails();
      await readings.submit("solarReturn");
      await expect(page.getByRole("heading", { level: 1, name: example.title })).toBeVisible();

      await page.getByRole("link", { name: example.chartTab, exact: true }).first().click();
      await expect(page).toHaveURL("/chart");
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
