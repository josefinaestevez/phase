import { expect, expectUnchanged, PARIS, test } from "./fixtures";
import { AccountMenu, labels, longDate, SignedInReadings } from "../pages/account";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("saves new details as Mine, then opens them on arrival", async ({ page, db }) => {
  await page.goto("/transits");
  const readings = new SignedInReadings(page);
  // Until the reader's own details are saved, new details are theirs by default.
  await expect(page.getByRole("radio", { name: labels.mine, exact: true })).toBeChecked();
  await readings.fillBirthDetails("1990-06-15");
  await readings.name.fill("Ada");
  await readings.submit("transits");

  await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /^Your transits for / })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  expect(await db.profiles()).toEqual([
    expect.objectContaining({ name: "Ada", is_self: true, birth_date: "1990-06-15", birth_time: "14:30:00", ...PARIS }),
  ]);

  // Saved details skip the form next time.
  await page.goto("/chart");
  await expect(page.getByRole("heading", { level: 1, name: "Your birth chart" })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  await expect(readings.resultsDetails).toHaveText(longDate("1990-06-15"));
});

test("keeps someone else's details only when asked", async ({ page, db }) => {
  await page.goto("/chart");
  const readings = new SignedInReadings(page);
  await page.getByRole("radio", { name: labels.someoneElses, exact: true }).check();
  await readings.fillBirthDetails("1985-03-02");
  await readings.name.fill("Bea");
  await readings.submit("chart");

  // Not kept: the results are labelled with the typed name, and nothing is stored.
  await expect(page.getByRole("heading", { level: 1, name: "Birth chart" })).toBeVisible();
  await expect(page.getByText("Bea", { exact: true })).toBeVisible();
  await expectUnchanged(() => db.profiles(), []);

  // Unsaved details on Birth chart: going back to the form asks first.
  await readings.changeDetails.click();
  await readings.leaveDialog("chart").getByRole("button", { name: labels.dontSave }).click();
  await page.getByRole("radio", { name: labels.someoneElses, exact: true }).check();
  await readings.name.fill("Bea");
  await page.getByRole("checkbox", { name: labels.keep, exact: true }).check();
  await readings.submit("chart");

  await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Bea");
  expect(await db.profiles()).toEqual([
    expect.objectContaining({
      name: "Bea",
      is_self: false,
      birth_date: "1985-03-02",
      birth_time: "14:30:00",
      ...PARIS,
    }),
  ]);
});

test("updates the reader's own and someone else's saved details when ticked", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const bea = await db.addProfile({ name: "Bea", birth_date: "1985-03-02" });
  const beaReading = await db.addReading(bea);
  const readings = new SignedInReadings(page);

  await page.goto("/chart");
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  await readings.changeDetails.click();
  await expect(readings.formPerson).toHaveValue(me);
  await readings.birthDate.fill("1990-06-16");
  await page.getByRole("checkbox", { name: labels.updateMine, exact: true }).check();
  await readings.submit("chart");
  await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
  await expect(readings.resultsDetails).toHaveText(longDate("1990-06-16"));

  await readings.changeDetails.click();
  await readings.formPerson.selectOption({ label: "Bea" });
  await expect(readings.birthDate).toHaveValue("1985-03-02");
  await readings.birthTime.fill("08:05");
  await page.getByRole("checkbox", { name: labels.update("Bea"), exact: true }).check();
  await readings.submit("chart");
  await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Bea");

  expect(await db.profiles()).toEqual([
    expect.objectContaining({ id: me, name: "Ada", is_self: true, birth_date: "1990-06-16", birth_time: "14:30:00" }),
    expect.objectContaining({ id: bea, name: "Bea", is_self: false, birth_date: "1985-03-02", birth_time: "08:05:00" }),
  ]);
  // Readings calculated from Bea's old details no longer claim to be hers.
  expect(await db.readings()).toEqual([expect.objectContaining({ id: beaReading, profile_id: null })]);
});

test("changing a saved person's details without ticking update leaves them as saved", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const readings = new SignedInReadings(page);

  await page.goto("/chart");
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  await readings.changeDetails.click();
  await readings.birthDate.fill("2000-01-01");
  await expect(page.getByRole("checkbox", { name: labels.updateMine, exact: true })).not.toBeChecked();
  await readings.submit("chart");

  await expect(readings.resultsDetails).toHaveText(longDate("2000-01-01"));
  // Not Ada's saved details any more, so the switcher shows them as entered details.
  await expect.poll(() => readings.shownPerson()).toBe("Entered details");
  await expectUnchanged(() => db.profiles(), [expect.objectContaining({ name: "Ada", birth_date: "1990-06-15" })]);
});

// Regression (#14): equal birth details don't make someone else "me".
test("a new person with the reader's birth details but another name isn't labelled as them", async ({ page, db }) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const readings = new SignedInReadings(page);

  await page.goto("/chart");
  await expect.poll(() => readings.shownPerson()).toBe("Ada (you)");
  await readings.switchTo(labels.someoneElse);
  await readings.fillBirthDetails("1990-06-15");
  await readings.name.fill("Dana");
  await readings.submit("chart");

  // Not kept yet: shown under the typed name, worded for someone else.
  await expect(page.getByRole("heading", { level: 1, name: "Birth chart" })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Dana");

  await readings.changeDetails.click();
  await readings.leaveDialog("chart").getByRole("button", { name: labels.dontSave }).click();
  await readings.name.fill("Dana");
  await page.getByRole("checkbox", { name: labels.keep, exact: true }).check();
  await readings.submit("chart");
  await expect(page.getByText(labels.detailsSaved, { exact: true })).toBeVisible();
  await expect.poll(() => readings.shownPerson()).toBe("Dana");
  await expect(page.getByRole("heading", { level: 1, name: "Birth chart" })).toBeVisible();

  expect(await db.profiles()).toEqual([
    expect.objectContaining({ name: "Ada", is_self: true, birth_date: "1990-06-15" }),
    expect.objectContaining({ name: "Dana", is_self: false, birth_date: "1990-06-15" }),
  ]);
});
