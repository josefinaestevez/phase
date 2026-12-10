import { expect, test } from "./fixtures";
import { AccountMenu } from "../pages/account";
import { STUB_SUMMARY, stubSummary } from "../fixtures/providers";

test.beforeEach(async ({ page, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);
});

for (const birth_time of ["14:30", null]) {
  test(`keeps a saved person's chart summary (birth time: ${birth_time}) without asking Gemini twice`, async ({
    page,
    db,
  }) => {
    const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15", birth_time });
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
}

test("doesn't keep a summary on a person whose details changed meanwhile", async ({ page, db }) => {
  const me = await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15", birth_time: "14:30" });
  await stubSummary(page, "/api/chart/summary");
  const title = { name: "Your chart in plain words", exact: true } as const;

  await page.goto("/chart");
  await expect(page.getByRole("button", title)).toBeVisible();
  await db.changeBirthTime(me, "09:00");
  const write = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("phase_profiles"));
  await page.getByRole("button", title).click();
  await write;
  expect(await db.chartSummary(me)).toBeNull();
});
