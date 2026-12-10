import { expect, test } from "./fixtures";
import { AccountMenu } from "../pages/account";
import { STUB_SUMMARY, stubSummary } from "../fixtures/providers";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

test("keeps a saved person's chart summary, and shows it again without asking Gemini", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });
  const requests = await stubSummary(page, "/api/chart/summary");
  const title = { name: "Your chart in plain words", exact: true } as const;

  await page.goto("/chart");
  await page.getByRole("button", title).click();
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);
  await expect
    .poll(() => db.chartSummary(me))
    .toMatchObject({ language: "en", data: STUB_SUMMARY, houseSystem: "placidus", nodeType: "true", forSelf: true });
  const asked = requests.bodies.length;

  await page.reload();
  await expect(page.getByRole("region", title)).toContainText(STUB_SUMMARY.headline);
  expect(requests.bodies).toHaveLength(asked);
});
