import type { Page } from "@playwright/test";
import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels, SignedInReadings } from "../pages/account";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

/** Calculates for someone not saved, so their details exist only on this page. */
async function calculateForEve(page: Page, view: "transits" | "chart") {
  const readings = new SignedInReadings(page);
  await page.goto(`/${view}`);
  await page.getByRole("radio", { name: labels.someoneElses, exact: true }).check();
  await readings.fillBirthDetails("1970-01-02", "03:04");
  await readings.name.fill("Eve");
  await readings.submit(view);
  await expect(page.getByText("Eve", { exact: true })).toBeVisible();
}

/** Nothing of Eve's results, and an empty form, on the readings page that's open. */
async function expectNothingOfEve(page: Page) {
  const readings = new SignedInReadings(page);
  await expect(readings.birthDate).toBeVisible();
  await expect(readings.birthDate).toHaveValue("");
  await expect(readings.birthTime).toHaveValue("");
  await expect(page.getByText(/\bEve\b/)).toHaveCount(0);
  await expect(page.getByText("January 2, 1970")).toHaveCount(0);
  await expect(readings.person).toBeHidden();
}

async function authStorage(page: Page) {
  const cookies = (await page.context().cookies()).filter((cookie) => cookie.name.startsWith("sb-"));
  const local = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("sb-")));
  return [...cookies.map((cookie) => cookie.name), ...local];
}

test("signing out clears the session and everything on the page", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const readings = new SignedInReadings(page);
  await page.goto("/transits");
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  expect(await authStorage(page)).not.toEqual([]);

  const menu = new AccountMenu(page);
  await menu.choose("Sign out");
  // Today's transits aren't saved: signing out asks first.
  await readings.leaveDialog("transits").getByRole("button", { name: labels.dontSave, exact: true }).click();

  await expect(page).toHaveURL("/");
  await expect(menu.signInButton).toBeVisible();
  await expect(menu.menuButton).toBeHidden();
  await expect.poll(() => authStorage(page)).toEqual([]);

  // Back to the readings page: a guest's empty form, not Ada's results.
  await page.goBack();
  await expect(page).toHaveURL("/transits");
  await expect(readings.birthDate).toHaveValue("");
  await expect(readings.person).toBeHidden();
  await expect(page.getByText(/\bAda\b/)).toHaveCount(0);
  await expect(page.getByRole("radio", { name: labels.mine })).toHaveCount(0);

  // Signing out only ends the session: saved data stays.
  await expectUnchanged(() => db.profiles().then((rows) => rows.length), 1);
  await expectUnchanged(() => db.readings(), []);
});

// Regression (#14): nothing calculated before signing out comes back with the next sign-in.
test("results calculated before signing out aren't visible after signing back in", async ({ page, db, account }) => {
  await calculateForEve(page, "transits");
  const menu = new AccountMenu(page);
  await menu.choose("Sign out");
  await new SignedInReadings(page)
    .leaveDialog("transits")
    .getByRole("button", { name: labels.dontSave, exact: true })
    .click();
  await expect(menu.signInButton).toBeVisible();

  await menu.signIn(account);
  await page.goBack();
  await expect(page).toHaveURL("/transits");
  await expect(menu.menuButton).toBeVisible();
  await expectNothingOfEve(page);

  // A fresh load of the page shows nothing of Eve's either.
  await page.goto("/transits");
  await expectNothingOfEve(page);
  await expectUnchanged(() => db.profiles(), []);
  await expectUnchanged(() => db.readings(), []);
});

test("signing out in another tab clears the page, and signing back in doesn't restore it", async ({
  page,
  db,
  account,
}) => {
  await calculateForEve(page, "chart");

  const other = await page.context().newPage();
  await other.goto("/my-data");
  await new AccountMenu(other).choose("Sign out");
  await expect(new AccountMenu(other).signInButton).toBeVisible();
  await other.close();

  const menu = new AccountMenu(page);
  await expect(menu.signInButton).toBeVisible();
  await expectNothingOfEve(page);

  await menu.signIn(account);
  await expectNothingOfEve(page);
  await expectUnchanged(() => db.profiles(), []);
});
