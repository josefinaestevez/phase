import { expect, expectUnchanged, signInFirst, test } from "./fixtures";
import { AccountMenu, labels } from "../pages/account";

test("Delete my data removes every saved person and reading, and only the reader's", async ({
  page,
  db,
  admin,
  account,
  otherAccount,
}) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const bea = await db.addProfile({ name: "Bea", birth_date: "1985-03-02" });
  await db.addReading(me);
  await db.addReading(bea);
  const stranger = await db.addProfile({ name: "Zoe", is_self: true, birth_date: "1960-01-01" }, otherAccount.id);
  await db.addReading(stranger, otherAccount.id);

  await page.goto("/");
  const menu = new AccountMenu(page);
  await menu.signIn(account);
  await menu.choose("My data");
  await expect(page).toHaveURL("/my-data");
  const people = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Delete / }) });
  await expect(people).toHaveCount(2);
  await expect(page.getByText("Ada (you)", { exact: true })).toBeVisible();
  await expect(page.getByText("Bea", { exact: true })).toBeVisible();
  await expect(page.getByText("Zoe")).toHaveCount(0);

  const deleteAll = page.getByRole("button", { name: "Delete my data", exact: true });
  const dialog = page.getByRole("dialog", { name: "Delete all your data?" });
  await deleteAll.click();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(deleteAll).toBeFocused();
  await expect(people).toHaveCount(2);
  await expectUnchanged(() => db.profiles().then((rows) => rows.length), 2);
  await expectUnchanged(() => db.readings().then((rows) => rows.length), 2);

  await deleteAll.click();
  await expect(dialog).toContainText("This can’t be undone.");
  await dialog.getByRole("button", { name: "Delete my data", exact: true }).click();
  await expect(page.getByText("All your saved people and readings were deleted.")).toBeVisible();
  await expect(page.getByText("You haven’t saved anyone yet.", { exact: false })).toBeVisible();
  await expect(people).toHaveCount(0);

  expect(await db.profiles()).toEqual([]);
  expect(await db.readings()).toEqual([]);
  // Another account's data stays, and so does the reader's sign-in.
  expect(await db.profiles(otherAccount.id)).toHaveLength(1);
  expect(await db.readings(otherAccount.id)).toHaveLength(1);
  const { data } = await admin.auth.admin.getUserById(account.id);
  expect(data.user?.email).toBe(account.email);
  await expect(menu.menuButton).toBeVisible();

  // Nothing left to open: the readings page starts from an empty form for the reader's own details.
  await menu.choose("My journal");
  await expect(page.getByText("You haven’t saved any readings yet.")).toBeVisible();
  await page.goto("/transits");
  await expect(page.getByRole("radio", { name: labels.mine, exact: true })).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Birth date", exact: true })).toHaveValue("");
});

for (const example of [
  {
    language: "en",
    locale: "en-US",
    remove: "Delete Bea",
    title: "Delete Bea?",
    cancel: "Cancel",
    confirm: "Delete",
    people: "Saved people",
  },
  {
    language: "es",
    locale: "es-AR",
    remove: "Eliminar a Bea",
    title: "¿Eliminar a Bea?",
    cancel: "Cancelar",
    confirm: "Eliminar",
    people: "Personas guardadas",
  },
] as const) {
  test.describe(`Deleting a person (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("asks in the app, and keeps their readings", async ({ page, db, account }) => {
      const bea = await db.addProfile({ name: "Bea", birth_date: "1985-03-02" });
      await db.addReading(bea);
      // Signed in through the English sign-in window, then read in the test's language.
      await signInFirst(page, account);
      await page.goto("/my-data");

      const remove = page.getByRole("button", { name: example.remove, exact: true });
      const dialog = page.getByRole("dialog", { name: example.title });
      await remove.click();
      await dialog.getByRole("button", { name: example.cancel, exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(remove).toBeFocused();
      await expectUnchanged(() => db.profiles().then((rows) => rows.length), 1);

      await remove.click();
      await dialog.getByRole("button", { name: example.confirm, exact: true }).click();
      await expect(remove).toHaveCount(0);
      await expect(page.getByRole("heading", { name: example.people, exact: true })).toBeFocused();
      expect(await db.profiles()).toEqual([]);
      expect(await db.readings()).toEqual([expect.objectContaining({ profile_id: null })]);
    });
  });
}
