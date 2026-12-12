import { localizedHref } from "@/lib/localized-href";
import { expect, STUB_SUMMARY, stubSummary, test } from "./fixtures/providers";
import { ReadingsPage } from "./pages/readings";

for (const example of [
  {
    language: "en",
    title: "Synastry",
    name: "Name (optional)",
    first: "First person",
    second: "Second person",
    useDetails: "Use these details",
    results: "Ana and Leo",
    swapped: "Leo and Ana",
    wheel: /Two-chart wheel: Ana’s chart inside, Leo’s in the outer ring/,
    themes: ["Attraction", "Communication", "Support", "Friction"],
    keyContacts: "Key contacts",
    aspect: /^(Ana’s \w+) .+ (Leo’s \w+)/,
    anaInLeo: "Ana’s planets in Leo’s houses",
    leoHouses: "Leo’s houses need a birth time.",
    leoInAna: "Leo’s planets in Ana’s houses",
    house: /\d+(st|nd|rd|th) house · /,
    sunRole: "Sun: identity, vitality and purpose",
    balance: "Elements and modalities",
    together: "Together",
    togetherLine: /^Together, the two lean most toward .+ signs\.$/,
    leoOnAna: "Leo’s planets on Ana’s Ascendant and Midheaven",
    anaOnLeo: "Ana’s planets on Leo’s Ascendant and Midheaven",
    summaryButton: "This connection in plain words",
    footnote: "* Written by an AI, inspired by the two birth charts.",
    swap: "Swap inside and outside",
    change: "Change Ana",
  },
  {
    language: "es",
    title: "Sinastría",
    name: "Nombre (opcional)",
    first: "Primera persona",
    second: "Segunda persona",
    useDetails: "Usar estos datos",
    results: "Ana y Leo",
    swapped: "Leo y Ana",
    wheel: /Rueda doble: la carta de Ana dentro, la de Leo en el anillo exterior/,
    themes: ["Atracción", "Comunicación", "Apoyo", "Fricción"],
    keyContacts: "Contactos clave",
    aspect: /^(\S+ de Ana) .+ (\S+ de Leo)/,
    anaInLeo: "Planetas de Ana en las casas de Leo",
    leoHouses: "Las casas de Leo necesitan una hora de nacimiento.",
    leoInAna: "Planetas de Leo en las casas de Ana",
    house: /Casa \d+\.ª · /,
    sunRole: "Sol: identidad, vitalidad y propósito",
    balance: "Elementos y modalidades",
    together: "En conjunto",
    togetherLine: /^En conjunto, las dos se inclinan sobre todo hacia signos .+\.$/,
    leoOnAna: "Planetas de Leo en el Ascendente y el Medio Cielo de Ana",
    anaOnLeo: "Planetas de Ana en el Ascendente y el Medio Cielo de Leo",
    summaryButton: "Este vínculo en palabras sencillas",
    footnote: "* Escrito por una IA, inspirado en las dos cartas natales.",
    swap: "Intercambiar dentro y fuera",
    change: "Cambiar Ana",
  },
] as const) {
  test.describe(`Synastry (${example.language})`, () => {
    test("compares two people entered in the form, with a summary only on request", async ({ page }) => {
      const summaries = await stubSummary(page, "/api/synastry/summary");
      const readings = new ReadingsPage(page, example.language);
      await page.goto(localizedHref("/synastry", example.language));
      await expect(page.getByRole("heading", { level: 1, name: example.title })).toBeVisible();

      // The first person, with a birth time.
      await readings.waitForHydration();
      await page.getByLabel(example.name).fill("Ana");
      await readings.fillBirthDetails();
      await page.getByRole("button", { name: example.useDetails, exact: true }).click();

      // Then the second, without one: focus moves to their step.
      await expect(page.getByRole("heading", { name: example.second })).toBeFocused();
      await expect(page.getByText("Ana", { exact: true })).toBeVisible();
      await page.getByLabel(example.name).fill("Leo");
      await readings.fillBirthDetails("1985-01-02", "");
      await page.getByRole("button", { name: example.useDetails, exact: true }).click();

      const results = page.getByRole("heading", { level: 2, name: example.results });
      await expect(results).toBeFocused();
      await expect(page.getByRole("img", { name: example.wheel })).toBeVisible();
      // The strongest contacts come first, each with its theme: at most five.
      const keyContacts = page.getByRole("region", { name: example.keyContacts });
      await expect(keyContacts.getByRole("heading", { level: 3 })).toHaveText(example.keyContacts);
      const contacts = keyContacts.getByRole("listitem");
      await expect(contacts.first()).toContainText(example.aspect);
      await expect(contacts.first()).toContainText(new RegExp(example.themes.join("|")));
      expect(await contacts.count()).toBeLessThanOrEqual(5);
      for (const theme of example.themes) {
        await expect(page.getByRole("heading", { level: 4, name: theme, exact: true })).toBeVisible();
      }
      await expect(page.getByRole("listitem").filter({ hasText: example.aspect }).first()).toBeVisible();
      // Leo has a birthplace but no birth time, so no houses of his own; Ana's planets can't be placed in them.
      await expect(page.getByRole("heading", { name: example.anaInLeo })).toBeVisible();
      await expect(page.getByText(example.leoHouses)).toBeVisible();
      await expect(page.getByRole("heading", { name: example.leoInAna })).toBeVisible();
      await expect(page.getByRole("listitem").filter({ hasText: example.house }).first()).toBeVisible();
      // Each person's element and modality balance, and the two together.
      const balance = page.getByRole("region", { name: example.balance });
      await expect(balance.getByRole("columnheader", { name: "Ana" })).toBeVisible();
      await expect(balance.getByRole("columnheader", { name: "Leo" })).toBeVisible();
      await expect(balance.getByRole("columnheader", { name: example.together })).toBeVisible();
      await expect(balance.getByRole("listitem").filter({ hasText: example.togetherLine })).toBeVisible();
      // Each placed planet says what it brings to that house.
      await expect(page.getByRole("listitem").filter({ hasText: example.sunRole }).last()).toBeVisible();
      // Ana has a birth time, so Leo's planets can be on her angles; Leo has none, so no list for his.
      await expect(page.getByRole("heading", { name: example.leoOnAna })).toBeVisible();
      await expect(page.getByRole("heading", { name: example.anaOnLeo })).toHaveCount(0);

      // The summary is asked for only on request, with both people's details and no names.
      expect(summaries.bodies).toHaveLength(0);
      await page.getByRole("button", { name: example.summaryButton, exact: true }).click();
      await expect(page.getByText(STUB_SUMMARY.headline)).toBeVisible();
      // As on the other readings, the disclaimer is a footnote below the charts.
      await expect(page.getByText(example.footnote)).toBeVisible();
      // Strict mode runs the dev effect twice, so count what was asked rather than expecting one.
      expect(summaries.bodies.length).toBeGreaterThan(0);
      const body = summaries.bodies[0] as Record<string, unknown>;
      expect(body).toMatchObject({
        a: { birthDate: "1990-06-15", birthTime: "14:30" },
        b: { birthDate: "1985-01-02" },
        language: example.language,
        forSelf: false,
        houseSystem: "placidus",
      });
      expect(JSON.stringify(body)).not.toContain("Ana");

      // Swapping puts Leo inside.
      await page.getByRole("button", { name: example.swap }).click();
      await expect(page.getByRole("heading", { level: 2, name: example.swapped })).toBeVisible();

      // Changing a person reopens their details as entered.
      await page.getByRole("button", { name: example.change }).click();
      await expect(page.getByRole("heading", { name: example.second })).toBeFocused();
      await expect(page.getByLabel(example.name)).toHaveValue("Ana");
      await expect(readings.birthDate).toHaveValue("1990-06-15");
    });
  });
}

test("offers to try again when the comparison fails", async ({ page }) => {
  await page.route("**/api/synastry", (route) => route.fulfill({ status: 500, json: { error: "x" } }));
  const readings = new ReadingsPage(page, "en");
  await page.goto("/synastry");
  await readings.fillBirthDetails();
  await page.getByRole("button", { name: "Use these details", exact: true }).click();
  await readings.fillBirthDetails("1985-01-02", "");
  await page.getByRole("button", { name: "Use these details", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText(
    "We couldn't compare these charts right now."
  );

  await page.unroute("**/api/synastry");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Person 1 and Person 2" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 4, name: "Attraction", exact: true })).toBeVisible();
});

test("reopens a person the comparison turned down, showing what to fix", async ({ page }) => {
  await page.route("**/api/synastry", (route) =>
    route.fulfill({
      status: 400,
      json: { error: "x", field: "birthDate", birthDateError: "tooEarly", person: "b" },
    })
  );
  const readings = new ReadingsPage(page, "en");
  await page.goto("/synastry");
  await readings.fillBirthDetails();
  await page.getByRole("button", { name: "Use these details", exact: true }).click();
  await page.getByLabel("Name (optional)").fill("Leo");
  await readings.fillBirthDetails("1985-01-02", "");
  await page.getByRole("button", { name: "Use these details", exact: true }).click();

  await expect(page.getByText("Leo’s birth details need a change before the charts can be compared.")).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: "Change Leo" }).click();
  // Focus goes straight to the field to fix.
  await expect(readings.birthDate).toBeFocused();
  await expect(page.getByLabel("Name (optional)")).toHaveValue("Leo");
  await expect(page.getByText("The birth date must be January 1, 1800 or later.")).toBeVisible();
});
