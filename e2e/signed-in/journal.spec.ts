import { expect, test } from "./fixtures";
import { AccountMenu, labels } from "../pages/account";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("saves today's reading, then opens and deletes it in the journal", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  await page.goto("/transits");
  const today = new Date().toLocaleDateString("en-US", { dateStyle: "long" });
  const heading = `Your transits for ${today}`;
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await page.getByRole("button", { name: labels.saveReading, exact: true }).click();
  await expect(page.getByText(labels.readingSaved)).toBeVisible();

  const [saved] = await db.readings();
  expect(await db.readings()).toEqual([expect.objectContaining({ profile_id: me })]);
  expect(new Date(saved.calculated_for).toDateString()).toBe(new Date().toDateString());

  // Today's saved reading is shown as saved when Ada's transits open again.
  await page.reload();
  await expect(page.getByText("You saved this reading today.")).toBeVisible();
  await expect(page.getByRole("button", { name: labels.saveReading, exact: true })).toBeHidden();
  expect(await db.readings()).toHaveLength(1);

  await new AccountMenu(page).choose("My journal");
  await expect(page).toHaveURL("/journal");
  const entry = page.getByRole("link", { name: /· Ada \(you\)$/ });
  await expect(entry).toHaveCount(1);
  await entry.click();

  await expect(page).toHaveURL(`/journal/${saved.id}`);
  await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  await expect(page.getByText("Ada (you)", { exact: true })).toBeVisible();

  // Cancelling the confirmation keeps it.
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Delete reading", exact: true }).click();
  await expect(page).toHaveURL(`/journal/${saved.id}`);
  expect(await db.readings()).toHaveLength(1);

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Permanently delete this reading?");
    void dialog.accept();
  });
  await page.getByRole("button", { name: "Delete reading", exact: true }).click();
  await expect(page).toHaveURL("/journal");
  await expect(page.getByText("You haven’t saved any readings yet.")).toBeVisible();
  expect(await db.readings()).toEqual([]);
  // Deleting a reading keeps the person.
  expect(await db.profiles()).toHaveLength(1);
});
