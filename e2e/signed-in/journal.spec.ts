import type { Page } from "@playwright/test";
import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels } from "../pages/account";
import { STUB_SUMMARY, stubExplanations, stubExplanationText, stubSummary } from "../fixtures/providers";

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
  const ask = page.getByRole("button", { name: "Your day in plain words", exact: true });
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
  await expect(page.getByRole("region", { name: "Your day in plain words", exact: true })).toContainText(
    STUB_SUMMARY.headline
  );
  expect(requests.bodies).toHaveLength(asked);
});

test("saves the explanations the reader opened, and the journal shows them without asking again", async ({
  page,
  db,
}) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const requests = await stubExplanations(page);
  const natalPositions = (scope: Page) =>
    scope.locator("section").filter({ has: scope.getByRole("heading", { name: "Your natal positions", exact: true }) });

  await page.goto("/transits");
  const card = page.getByRole("article").first();
  await card.locator("summary").filter({ hasText: "What this means" }).click();
  await expect(card.getByText("What it may mean for you.")).toBeVisible();
  expect(requests.bodies).toHaveLength(1);
  const [transit] = requests.bodies;
  const transitText = stubExplanationText(transit);
  await expect(card.getByText(transitText, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: labels.saveReading, exact: true }).click();
  await expect(page.getByText(labels.readingSaved)).toBeVisible();
  const [saved] = await db.readings();
  const transitKey = `transit:${transit.section.id}`;
  expect(await db.readingExplanations(saved.id)).toEqual({ [transitKey]: { en: transitText } });

  // One opened after saving is added to the saved reading too, as a summary would be.
  const positions = natalPositions(page);
  await positions.locator("summary").filter({ hasText: "What this means" }).click();
  const positionsText = stubExplanationText({ section: { kind: "natalPositions" }, language: "en" });
  await expect(positions.getByText(positionsText, { exact: true })).toBeVisible();
  await expect
    .poll(() => db.readingExplanations(saved.id))
    .toEqual({
      [transitKey]: { en: transitText },
      natalPositions: { en: positionsText },
    });

  // The journal shows them as saved, without asking Gemini.
  const asked = requests.bodies.length;
  await page.goto(`/journal/${saved.id}`);
  const savedCard = page.getByRole("article").first();
  await savedCard.locator("summary").filter({ hasText: "What this means" }).click();
  await expect(savedCard.getByText(transitText, { exact: true })).toBeVisible();
  const savedPositions = natalPositions(page);
  await savedPositions.locator("summary").filter({ hasText: "What this means" }).click();
  await expect(savedPositions.getByText(positionsText, { exact: true })).toBeVisible();
  // A section not opened before shows only its static text: a saved reading never asks.
  const other = page.getByRole("article").nth(1);
  await other.locator("summary").filter({ hasText: "What this means" }).click();
  await expect(other.locator("details[open]")).toContainText("What it is.");
  await expect(other.getByText("What it may mean for you.")).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(requests.bodies).toHaveLength(asked);
});

test("a long name wraps in the list on a phone", async ({ page, db }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await db.addReading(await db.addProfile({ name: "N".repeat(80), is_self: true, birth_date: "1990-06-15" }));

  await page.goto("/journal");
  await expect(page.getByRole("link", { name: /N{80}/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("paging moves focus to the journal heading", async ({ page, db }) => {
  await Promise.all(Array.from({ length: 21 }, () => db.addReading(null)));

  await page.goto("/journal");
  const heading = page.getByRole("heading", { level: 1 });
  for (const button of ["More readings", "Previous readings"]) {
    await page.getByRole("button", { name: button }).click();
    await expect(heading).toBeFocused();
  }
});

test("the home page's journal link opens the journal, in English and Spanish", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open my journal", exact: true }).click();
  await expect(page).toHaveURL("/journal");
  await expect(page.getByRole("heading", { level: 1, name: "My journal" })).toBeVisible();

  await page.goto("/es");
  await expect(
    page.getByText("Las lecturas, revoluciones solares y sinastrías que guardes se quedan en tu diario.")
  ).toBeVisible();
  await page.getByRole("link", { name: "Abrir mi diario", exact: true }).click();
  await expect(page).toHaveURL("/journal");
  await expect(page.getByRole("heading", { level: 1, name: "Mi diario" })).toBeVisible();
});
