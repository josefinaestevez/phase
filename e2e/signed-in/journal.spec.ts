import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels } from "../pages/account";
import { STUB_SUMMARY, stubSummary } from "../fixtures/providers";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("saves today's reading, then opens and deletes it in the journal", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  const before = Date.now();
  await page.goto("/transits");
  await page.getByRole("button", { name: labels.saveReading, exact: true }).click();
  await expect(page.getByText(labels.readingSaved)).toBeVisible();

  const [saved] = await db.readings();
  expect(await db.readings()).toEqual([expect.objectContaining({ profile_id: me })]);
  const calculatedFor = new Date(saved.calculated_for);
  expect(calculatedFor.getTime()).toBeGreaterThanOrEqual(before - 1000);
  expect(calculatedFor.getTime()).toBeLessThanOrEqual(Date.now());
  // Dated from the calculation, not the clock now, so the test holds across midnight.
  const heading = `Your transits for ${calculatedFor.toLocaleDateString("en-US", { dateStyle: "long" })}`;
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();

  // The browser's "today" pinned to the calculation's, for the same reason.
  await page.clock.setFixedTime(calculatedFor);
  // Today's saved reading is shown as saved when Ada's transits open again.
  await page.reload();
  await expect(page.getByText("You saved this reading today.")).toBeVisible();
  await expect(page.getByRole("button", { name: labels.saveReading, exact: true })).toBeHidden();
  await expectUnchanged(() => db.readings().then((rows) => rows.length), 1);

  await new AccountMenu(page).choose("My journal");
  await expect(page).toHaveURL("/journal");
  const entry = page.getByRole("link", { name: /· Ada \(you\)$/ });
  await expect(entry).toHaveCount(1);
  await entry.click();

  await expect(page).toHaveURL(`/journal/${saved.id}`);
  await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  await expect(page.getByText("Ada (you)", { exact: true })).toBeVisible();

  // Cancelling the confirmation keeps it.
  const deleteButton = page.getByRole("button", { name: "Delete reading", exact: true });
  const dialog = page.getByRole("dialog", { name: "Delete this reading?" });
  await deleteButton.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("This can’t be undone.");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(deleteButton).toBeFocused();
  await expect(page).toHaveURL(`/journal/${saved.id}`);
  await expectUnchanged(() => db.readings().then((rows) => rows.length), 1);

  await deleteButton.click();
  await dialog.getByRole("button", { name: "Delete reading", exact: true }).click();
  await expect(page).toHaveURL("/journal");
  await expect(page.getByText("You haven’t saved any readings yet.")).toBeVisible();
  expect(await db.readings()).toEqual([]);
  // Deleting a reading keeps the person.
  expect(await db.profiles()).toHaveLength(1);
});

test("saves the day summary the reader asked for, and the journal shows it", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const requests = await stubSummary(page, "/api/summary");

  await page.goto("/transits");
  const ask = page.getByRole("button", { name: "Explain my day in plain words", exact: true });
  await expect(ask).toBeVisible();
  expect(requests.bodies).toEqual([]);
  await ask.click();
  const summary = page.getByRole("region", { name: "Your day in plain words", exact: true });
  await expect(summary).toContainText(STUB_SUMMARY.headline);

  await page.getByRole("button", { name: labels.saveReading, exact: true }).click();
  await expect(page.getByText(labels.readingSaved)).toBeVisible();
  const [saved] = await db.readings();
  expect(await db.readingSummary(saved.id)).toEqual({ data: STUB_SUMMARY, language: "en" });

  // Reopening it shows the saved summary without asking Gemini again.
  const asked = requests.bodies.length;
  await page.goto(`/journal/${saved.id}`);
  await expect(page.getByRole("region", { name: "Your day in plain words", exact: true })).toContainText(STUB_SUMMARY.headline);
  expect(requests.bodies).toHaveLength(asked);
});
