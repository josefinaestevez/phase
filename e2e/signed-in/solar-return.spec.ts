import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels } from "../pages/account";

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

  // A return dated ahead doesn't hide today's transits: they can still be saved.
  await page.goto("/transits");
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
