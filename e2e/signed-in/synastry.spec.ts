import { expect, PARIS, test } from "./fixtures";
import { AccountMenu } from "../pages/account";
import { STUB_SUMMARY, stubSummary } from "../fixtures/providers";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("saves a comparison of two saved people with its summary, then opens and deletes it in the journal", async ({
  page,
  db,
}) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  await db.addProfile({ name: "Leo", is_self: false, birth_date: "1985-01-02", birth_time: null });
  await stubSummary(page, "/api/synastry/summary");

  await page.goto("/synastry");
  // Ada (the reader) comes first, and someone else second.
  await expect(page.getByLabel("Whose chart?")).toHaveValue(/.+/);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Second person" })).toBeFocused();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Ada and Leo" })).toBeVisible();

  await page.getByRole("button", { name: "This connection in plain words", exact: true }).click();
  await expect(page.getByText(STUB_SUMMARY.headline)).toBeVisible();
  await page.getByRole("button", { name: "Save comparison", exact: true }).click();
  await expect(page.getByText("Comparison saved.")).toBeVisible();

  const [saved] = await db.readings();
  expect(await db.readings()).toEqual([expect.objectContaining({ profile_id: null })]);
  const snapshot = await db.readingSnapshot(saved.id);
  expect(snapshot).toMatchObject({
    kind: "synastry",
    names: ["Ada", "Leo"],
    summary: { language: "en", data: STUB_SUMMARY, houseSystem: "placidus", forSelf: true },
  });
  for (const key of ["birthDate", "birthPlace", "birthTime", "lat", "lon"]) expect(snapshot).not.toHaveProperty(key);
  expect(JSON.stringify(snapshot)).not.toContain(PARIS.birth_place);

  // Saving the same comparison again replaces the row; swapping the two is another comparison.
  await page.getByRole("button", { name: "Swap inside and outside" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Leo and Ada" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save comparison", exact: true })).toBeVisible();
  expect(await db.readings()).toHaveLength(1);
  // Back to the saved order: it shows as saved, and its summary stays in the journal.
  await page.getByRole("button", { name: "Swap inside and outside" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Ada and Leo" })).toBeVisible();
  await expect(page.getByText("Comparison saved.")).toBeVisible();
  expect(await db.readings()).toHaveLength(1);
  expect(await db.readingSnapshot(saved.id)).toMatchObject({ summary: { data: STUB_SUMMARY } });

  await new AccountMenu(page).choose("My journal");
  const entry = page.getByRole("link", { name: /^Synastry: Ada and Leo · / });
  await expect(entry).toHaveCount(1);
  await entry.click();

  await expect(page).toHaveURL(`/journal/${saved.id}`);
  await expect(page.getByRole("heading", { level: 2, name: "Synastry: Ada and Leo" })).toBeVisible();
  await expect(page.getByText(STUB_SUMMARY.headline)).toBeVisible();
  await expect(page.getByRole("img", { name: /Two-chart wheel: Ada’s chart inside, Leo’s/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 4, name: "Attraction", exact: true })).toBeVisible();
  // Key contacts are ranked from the saved aspects, so a saved comparison shows them too.
  await expect(page.getByRole("region", { name: "Key contacts" }).getByRole("listitem").first()).toContainText(
    /^Ada’s \w+ .+ Leo’s \w+/
  );
  // A saved comparison isn't cast again.
  await expect(page.getByRole("button", { name: "Swap inside and outside" })).toBeHidden();

  await page.getByRole("button", { name: "Delete reading", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Delete this reading?" })
    .getByRole("button", { name: "Delete reading", exact: true })
    .click();
  await expect(page).toHaveURL("/journal");
  expect(await db.readings()).toEqual([]);
});
