import { expect, test } from "./fixtures/providers";

test("links a favicon, an app icon and a manifest that all respond", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('head link[rel~="icon"], head link[rel="apple-touch-icon"], head link[rel="manifest"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(hrefs.some((href) => href.includes("/favicon.ico"))).toBe(true);
  expect(hrefs.some((href) => href.includes("/icon.svg"))).toBe(true);
  expect(hrefs.some((href) => href.includes("/apple-icon.png"))).toBe(true);
  expect(hrefs.some((href) => href.includes("/manifest.webmanifest"))).toBe(true);

  for (const href of hrefs) {
    expect((await request.get(href)).ok(), href).toBe(true);
  }

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  }
});
