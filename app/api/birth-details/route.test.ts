import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => vi.useRealTimers());

function checkBirthDetails(birthDate: string, place: { birthPlace: string; lat: number; lon: number }) {
  return POST(
    new Request("http://localhost/api/birth-details", {
      method: "POST",
      body: JSON.stringify({ ...place, birthDate }),
    })
  );
}

it("accepts today in Tokyo and rejects the same calendar date in Buenos Aires", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T23:45:00Z"));
  const tokyo = await checkBirthDetails("2026-12-06", { birthPlace: "Tokyo", lat: 35.68, lon: 139.69 });
  const buenosAires = await checkBirthDetails("2026-12-06", { birthPlace: "Buenos Aires", lat: -34.6, lon: -58.38 });
  expect(tokyo.status).toBe(200);
  expect(buenosAires.status).toBe(400);
  expect(await buenosAires.json()).toMatchObject({ field: "birthDate", birthDateError: "future" });
});
