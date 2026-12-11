import { test as setup } from "@playwright/test";

// The dev server compiles each route on first use, which can take longer than the
// browser's 15 s calculation timeout. Compile the pages, the birth details check and the calculation APIs once first.
setup("warm up pages and calculation APIs", async ({ request }) => {
  setup.setTimeout(180_000);
  const birthData = { birthDate: "1990-06-15", birthTime: "14:30", birthPlace: "Paris", lat: 48.8566, lon: 2.3522 };
  for (const path of ["/", "/transits", "/chart", "/solar-return", "/synastry", "/journal", "/my-data"]) {
    await request.get(path, { timeout: 120_000 });
  }
  for (const path of ["/api/birth-details", "/api/transits", "/api/chart", "/api/solar-return"]) {
    await request.post(path, { data: birthData, timeout: 120_000 });
  }
  await request.post("/api/synastry", { data: { a: birthData, b: birthData }, timeout: 120_000 });
});
