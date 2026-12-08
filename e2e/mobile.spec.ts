import { expect, test } from "@playwright/test";

// iPhone 16 Pro Max (#120). Chromium can't draw iOS Safari's inputs, so this checks the rules that
// override them and that the fields line up.
test.use({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true });

test("the birth form's fields line up on a large phone", async ({ page }) => {
  await page.goto("/transits");
  const date = page.locator("#birthDate");
  const time = page.locator("#birthTime");
  await expect(date).toBeVisible();

  for (const field of [date, time]) await expect(field).toHaveCSS("appearance", "none");
  const [dateBox, timeBox, placeBox] = await Promise.all(
    [date, time, page.locator("#birthPlace")].map(async (field) => (await field.boundingBox())!)
  );
  expect(timeBox.width).toBe(dateBox.width);
  expect(timeBox.height).toBe(dateBox.height);
  expect(placeBox.height).toBe(dateBox.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(440);
});
