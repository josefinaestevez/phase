import { expect, test } from "./fixtures/providers";

test("robots.txt points to a sitemap whose pages all respond", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toMatch(/^Sitemap: https:\/\/.+\/sitemap\.xml$/m);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
  expect(paths).toContain("/glossary");
  for (const path of paths) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});

test("public pages name their canonical address", async ({ page }) => {
  for (const path of ["/", "/transits", "/chart", "/solar-return", "/glossary"]) {
    await page.goto(path);
    const href = await page.locator('head link[rel="canonical"]').getAttribute("href");
    expect(new URL(href!).pathname, path).toBe(path);
  }
});

test("home and glossary carry structured data, and the glossary its own share image", async ({ page, request }) => {
  const structuredData = async () =>
    JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);

  await page.goto("/");
  expect((await structuredData())["@type"]).toBe("WebSite");

  await page.goto("/glossary");
  expect((await structuredData())["@type"]).toBe("DefinedTermSet");
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const url = new URL((await page.locator(selector).getAttribute("content"))!);
    expect(url.pathname).toBe("/glossary/opengraph-image");
    const image = await request.get(url.pathname);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
});
