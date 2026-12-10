import { find } from "geo-tz";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

// The real lookup, except where a test gives it a zone the runtime doesn't know.
vi.mock("geo-tz", async (importOriginal) => {
  const actual = await importOriginal<typeof import("geo-tz")>();
  return { ...actual, find: vi.fn(actual.find) };
});

afterEach(() => vi.useRealTimers());

function checkBirthDetails(
  birthDate: string,
  place: { birthPlace: string; lat: number; lon: number },
  rest: { birthTime?: string; language?: "en" | "es" } = {}
) {
  return POST(
    new Request("http://localhost/api/birth-details", {
      method: "POST",
      body: JSON.stringify({ ...place, ...rest, birthDate }),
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

it.each([
  ["en", "We couldn't find this place's timezone."],
  ["es", "No hemos encontrado la zona horaria de este lugar."],
] as const)("rejects a birth time at a place with no usable timezone (%s)", async (language, message) => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  vi.mocked(find).mockReturnValueOnce(["Nowhere/Unknown"]);
  const place = { birthPlace: "Nowhere", lat: 0, lon: 0 };
  const res = await checkBirthDetails("1990-05-04", place, { birthTime: "10:30", language });
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({
    error: expect.stringContaining(message),
    field: "birthPlace",
    birthPlaceError: "noTimezone",
  });
});

it("accepts a place with no usable timezone when there is no birth time", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  vi.mocked(find).mockReturnValueOnce(["Nowhere/Unknown"]);
  const res = await checkBirthDetails("1990-05-04", { birthPlace: "Nowhere", lat: 0, lon: 0 });
  expect(res.status).toBe(200);
});

it("asks to try again, not for another place, when the timezone lookup itself fails", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  const fail = () => {
    throw new Error("no timezone data");
  };
  vi.mocked(find).mockImplementationOnce(fail).mockImplementationOnce(fail);
  const place = { birthPlace: "Paris", lat: 48.85, lon: 2.35 };
  const res = await checkBirthDetails("1990-05-04", place, { birthTime: "10:30" });
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "We couldn't check the birth details. Please try again." });
});
