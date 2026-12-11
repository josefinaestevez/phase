import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels, SignedInReadings } from "../pages/account";
import { STUB_SUMMARY, stubSummary } from "../fixtures/providers";

/** The stubbed summary as saved by Ada's own return with the default chart settings. */
const SAVED_SUMMARY = { data: STUB_SUMMARY, language: "en", houseSystem: "placidus", nodeType: "true", forSelf: true };

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("saves a solar return, then opens and deletes it in the journal", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  // A year ahead, so the saved return is dated after today's transits: it must not hide them.
  const year = new Date().getUTCFullYear() + 1;
  await page.goto("/solar-return");
  await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
  await page.getByLabel("Year", { exact: true }).selectOption(String(year));
  await expect(page.getByLabel("Year", { exact: true })).toHaveValue(String(year));
  await expect(page.getByText(new RegExp(`June 1[45], ${year}`))).toBeVisible();

  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();

  const [saved] = await db.readings();
  expect(await db.readings()).toEqual([expect.objectContaining({ profile_id: me })]);
  const snapshot = await db.readingSnapshot(saved.id);
  expect(snapshot).toMatchObject({ kind: "solar-return", year, placeName: null, approximate: false });
  // Dated by the return moment, and holding no raw birth details.
  expect(new Date(saved.calculated_for).toISOString()).toBe(new Date(snapshot.moment as string).toISOString());
  for (const key of ["birthDate", "birthPlace", "birthTime", "lat", "lon"]) expect(snapshot).not.toHaveProperty(key);

  // Changing the year is another return, not an update of the saved one.
  await page.getByLabel("Year", { exact: true }).selectOption(String(year + 1));
  await expect(page.getByRole("button", { name: "Save solar return", exact: true })).toBeVisible();
  await expectUnchanged(() => db.readings().then((rows) => rows.length), 1);
  // Back to the saved one: it shows as saved, and saving it never adds a second row.
  await page.getByLabel("Year", { exact: true }).selectOption(String(year));
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  expect(await db.readings()).toHaveLength(1);

  // A return dated ahead doesn't hide today's transits: they can still be saved.
  await page.getByRole("navigation").getByRole("link", { name: "Transits", exact: true }).click();
  await expect(page).toHaveURL("/transits");
  await expect(page.getByRole("button", { name: labels.saveReading, exact: true })).toBeVisible();
  await expect(page.getByText("You saved this reading today.")).toBeHidden();

  // Today's transits aren't saved, so leaving Transits asks first.
  await new AccountMenu(page).choose("My journal");
  await page
    .getByRole("dialog", { name: labels.leaveTransits })
    .getByRole("button", { name: labels.dontSave, exact: true })
    .click();
  const entry = page.getByRole("link", { name: new RegExp(`^Solar return ${year} · .* · Ada \\(you\\)$`) });
  await expect(entry).toHaveCount(1);
  await entry.click();

  await expect(page).toHaveURL(`/journal/${saved.id}`);
  await expect(page.getByRole("heading", { level: 2, name: `Your solar return ${year}` })).toBeVisible();
  await expect(page.getByText("Place: birthplace")).toBeVisible();
  await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Planets and nodes" })).toBeVisible();

  await page.getByRole("button", { name: "Delete reading", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Delete this reading?" })
    .getByRole("button", { name: "Delete reading", exact: true })
    .click();
  await expect(page).toHaveURL("/journal");
  expect(await db.readings()).toEqual([]);
});

test("saves the summary the reader asked for with the return, and the journal shows it", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const requests = await stubSummary(page, "/api/solar-return/summary");

  await page.goto("/solar-return");
  await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Your year in plain words", exact: true }).click();
  const title = { name: "Your year in plain words", exact: true } as const;
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);

  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  const [saved] = await db.readings();
  expect(await db.readingSummary(saved.id)).toEqual(SAVED_SUMMARY);

  // Reopening it shows the saved summary without asking Gemini again.
  const asked = requests.bodies.length;
  await page.goto(`/journal/${saved.id}`);
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);
  expect(requests.bodies).toHaveLength(asked);
});

test("a summary asked for after saving the return is added to the saved return", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  await stubSummary(page, "/api/solar-return/summary");

  await page.goto("/solar-return");
  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  const [saved] = await db.readings();
  expect(await db.readingSummary(saved.id)).toBeUndefined();

  await page.getByRole("button", { name: "Your year in plain words", exact: true }).click();
  await expect(page.getByRole("region", { name: "Your year in plain words", exact: true })).toContainText(
    STUB_SUMMARY.headline
  );
  await expect.poll(() => db.readingSummary(saved.id)).toEqual(SAVED_SUMMARY);
  expect(await db.readings()).toHaveLength(1);
});

test("a return already in the journal shows as saved, with its summary, after a reload", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const requests = await stubSummary(page, "/api/solar-return/summary");
  const title = { name: "Your year in plain words", exact: true } as const;

  await page.goto("/solar-return");
  await page.getByRole("button", title).click();
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);
  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  const [saved] = await db.readings();
  const asked = requests.bodies.length;

  await page.reload();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);
  expect(requests.bodies).toHaveLength(asked);
  expect(await db.readingSummary(saved.id)).toEqual(SAVED_SUMMARY);
  expect(await db.readings()).toHaveLength(1);
});

test("a return saved before its person is linked to them when opened again", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  await page.goto("/solar-return");
  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  const [saved] = await db.readings();
  await db.unlinkReading(saved.id);

  await page.reload();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  await expect.poll(() => db.readings()).toEqual([expect.objectContaining({ id: saved.id, profile_id: me })]);
});

test("a saved transit reading is still found when a solar return is saved after it", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  await page.goto("/transits");
  await page.getByRole("button", { name: labels.saveReading, exact: true }).click();
  await expect(page.getByText(labels.readingSaved)).toBeVisible();
  const [transitReading] = await db.readings();

  await page.goto("/solar-return");
  await page.getByLabel("Year", { exact: true }).selectOption(String(new Date().getUTCFullYear() + 2));
  await page.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  expect(await db.readings()).toHaveLength(2);

  // Opening Transits again still shows today's saved reading, though the return is dated later.
  await page.clock.setFixedTime(new Date(transitReading.calculated_for));
  await page.goto("/transits");
  await expect(page.getByText("You saved this reading today.")).toBeVisible();
});

test("Solar return asks before leaving an unsaved return: Cancel, Don't save, Save", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const readings = new SignedInReadings(page);
  const nav = page.getByRole("navigation");
  const dialog = readings.leaveDialog("solar-return");

  await page.goto("/solar-return");
  await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();

  // Cancel: stays on the return, nothing saved.
  await nav.getByRole("link", { name: "Birth chart", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: labels.cancel, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/solar-return");
  await expectUnchanged(() => db.readings(), []);

  // Don't save: leaves, nothing saved.
  await nav.getByRole("link", { name: "Birth chart", exact: true }).click();
  await dialog.getByRole("button", { name: labels.dontSave, exact: true }).click();
  await expect(page).toHaveURL("/chart");
  await expectUnchanged(() => db.readings(), []);

  // Back on the return it is still unsaved. Save: saves it, then leaves.
  await nav.getByRole("link", { name: "Solar return", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save solar return", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Birth chart", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Save solar return", exact: true }).click();
  await expect(page).toHaveURL("/chart");
  expect(await db.readings()).toEqual([expect.objectContaining({ calculated_for: expect.any(String) })]);

  // Saved, so coming back and leaving again asks nothing.
  await nav.getByRole("link", { name: "Solar return", exact: true }).click();
  await expect(page.getByText("Solar return saved.")).toBeVisible();
  await nav.getByRole("link", { name: "Birth chart", exact: true }).click();
  await expect(page).toHaveURL("/chart");
  await expect(dialog).toBeHidden();
  expect(await db.readings()).toHaveLength(1);
});

test.describe("the place picked for a solar return (#184)", () => {
  const paris = { displayName: "Paris, Île-de-France, France", lat: 48.8566, lon: 2.3522 };

  test("is kept for the person after a reload, saved from beside it, and back to the birthplace", async ({
    page,
    db,
  }) => {
    const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
    const year = new Date().getUTCFullYear();
    const card = page.getByRole("button", { name: "Save to my journal", exact: true });

    await page.goto("/solar-return");
    await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Save solar return", exact: true }).click();
    await expect(page.getByText(`In your journal: ${year}, ${paris.displayName}.`)).toBeVisible();
    expect(await db.readings()).toHaveLength(1);

    // Another place is another return: beside the place it reads as not saved, and Save is right there.
    await page.getByRole("button", { name: "Change place", exact: true }).click();
    await page.getByRole("combobox", { name: "Place of the solar return" }).fill("Paris");
    await page.getByRole("option", { name: /^Paris/ }).click();
    await expect(page.getByText("(birthplace)")).toBeHidden();
    await expect(page.getByText("This year and place aren’t in your journal yet.")).toBeVisible();
    await expect.poll(() => db.solarReturnPlace(me)).toEqual(paris);
    await expectUnchanged(() => db.readings().then((rows) => rows.length), 1);

    await card.click();
    await expect(page.getByText(`In your journal: ${year}, ${paris.displayName}.`)).toBeVisible();
    await expect(page.getByText("Solar return saved.")).toBeVisible();
    await expect.poll(() => db.readings().then((rows) => rows.length)).toBe(2);

    // A reload opens on the place picked, still saved.
    await page.reload();
    await expect(page.getByText("Moment of the return", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Use the birthplace", exact: true })).toBeVisible();
    await expect(page.getByText("(birthplace)")).toBeHidden();
    await expect(page.getByText(`In your journal: ${year}, ${paris.displayName}.`)).toBeVisible();

    await page.getByRole("button", { name: "Use the birthplace", exact: true }).click();
    await expect(page.getByText("(birthplace)")).toBeVisible();
    await expect.poll(() => db.solarReturnPlace(me)).toBeNull();
    await page.reload();
    await expect(page.getByText("(birthplace)")).toBeVisible();
  });

  test("hides “Details saved.” once another year is picked, so it can't read as the return", async ({ page, db }) => {
    const readings = new SignedInReadings(page);
    await page.goto("/solar-return");
    await readings.fillBirthDetails("1985-03-02");
    await page.getByRole("radio", { name: labels.someoneElses, exact: true }).check();
    await readings.name.fill("Bea");
    await page.getByRole("checkbox", { name: labels.keep, exact: true }).check();
    await page.getByRole("button", { name: /^Show (my )?solar return$/ }).click();
    await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
    await expect.poll(() => db.profiles().then((rows) => rows.length)).toBe(1);

    const year = new Date().getUTCFullYear() + 1;
    await page.getByLabel("Year", { exact: true }).selectOption(String(year));
    await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeHidden();
    await expect(page.getByText("This year and place aren’t in your journal yet.")).toBeVisible();
  });

  test("in Spanish, opens on the place kept and saves from beside it", async ({ page, db }) => {
    const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
    const year = new Date().getUTCFullYear();
    await page.goto("/es/solar-return");
    await page.getByRole("button", { name: "Cambiar lugar", exact: true }).click();
    await page.getByRole("combobox", { name: "Lugar de la revolución solar" }).fill("Paris");
    const place = "París, Isla de Francia, Francia";
    await page.getByRole("option", { name: /^París/ }).click();
    await expect(page.getByText("Este año y este lugar todavía no están en tu diario.")).toBeVisible();
    await expect.poll(() => db.solarReturnPlace(me)).toMatchObject({ displayName: place });

    await page.reload();
    await expect(page.getByRole("button", { name: "Usar el lugar de nacimiento", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Guardar en mi diario", exact: true }).click();
    await expect(page.getByText(`En tu diario: ${year}, ${place}.`)).toBeVisible();
    await expect.poll(() => db.readings().then((rows) => rows.length)).toBe(1);
  });
});
