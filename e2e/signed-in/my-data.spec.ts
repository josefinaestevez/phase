import { expect, expectUnchanged, test } from "./fixtures";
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
  page.once("dialog", (dialog) => dialog.dismiss());
  await deleteAll.click();
  await expect(people).toHaveCount(2);
  await expectUnchanged(() => db.profiles().then((rows) => rows.length), 2);
  await expectUnchanged(() => db.readings().then((rows) => rows.length), 2);

  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Permanently delete all saved people and readings? This can’t be undone.");
    void dialog.accept();
  });
  await deleteAll.click();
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
