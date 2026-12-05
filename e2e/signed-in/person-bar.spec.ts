import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu, labels, longDate, SignedInReadings } from "../pages/account";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("switches person with Show, and Change details opens the person shown", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const bea = await db.addProfile({ name: "Bea", birth_date: "1985-03-02", birth_time: "08:05" });
  const before = await db.profiles();
  const readings = new SignedInReadings(page);

  await page.goto("/chart");
  await expect(readings.person).toHaveValue(me);
  await expect(page.getByRole("heading", { level: 1, name: "Your birth chart" })).toBeVisible();
  // Show does nothing while the pick is whoever is shown.
  await expect(readings.showPerson).toHaveAttribute("aria-disabled", "true");

  // Picking alone doesn't switch (WCAG 3.2.2): only Show does.
  await readings.person.selectOption({ label: "Bea" });
  await expect(readings.resultsDetails).toHaveText(longDate("1990-06-15"));
  await expect(readings.showPerson).not.toHaveAttribute("aria-disabled", "true");
  await readings.showPerson.click();

  await expect(readings.resultsDetails).toHaveText(longDate("1985-03-02"));
  await expect(readings.person).toHaveValue(bea);
  await expect(page.getByRole("heading", { level: 1, name: "Birth chart" })).toBeVisible();
  await expect(readings.showPerson).toHaveAttribute("aria-disabled", "true");

  // The results are shared with Transits, still Bea's.
  await page.getByRole("navigation").getByRole("link", { name: "Transits", exact: true }).click();
  await expect(page).toHaveURL("/transits");
  await expect(page.getByRole("heading", { level: 1, name: /^Transits for / })).toBeVisible();
  await expect(readings.person).toHaveValue(bea);

  await readings.changeDetails.click();
  // Today's transits for Bea aren't saved: leaving the results asks first.
  await readings.leaveDialog("transits").getByRole("button", { name: labels.dontSave }).click();
  await expect(readings.formPerson).toHaveValue(bea);
  await expect(readings.birthDate).toHaveValue("1985-03-02");
  await expect(readings.birthTime).toHaveValue("08:05");

  // Back on the form; switching changes nothing that's saved.
  await expectUnchanged(() => db.profiles(), before);
  await expectUnchanged(() => db.readings(), []);
});

test("Someone else… in the person bar goes back to an empty form", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const readings = new SignedInReadings(page);

  await page.goto("/chart");
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  await readings.switchTo(labels.someoneElse);

  await expect(page.getByRole("heading", { level: 1, name: "Birth chart" })).toBeVisible();
  await expect(readings.formPerson).toHaveValue("new");
  await expect(readings.birthDate).toHaveValue("");
  await expect(readings.person).toBeHidden();
  await expectUnchanged(() => db.profiles().then((rows) => rows.length), 1);
});
