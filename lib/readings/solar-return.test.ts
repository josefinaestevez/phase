import { describe, expect, it } from "vitest";
import { formatReturnDate, formatReturnMoment, returnYears, solarReturnRequest } from "./solar-return";

describe("returnYears", () => {
  it("lists the years after birth up to five years from now, newest first", () => {
    const years = returnYears("2020-06-15", new Date("2026-03-01T00:00:00Z"));
    expect(years).toEqual([2031, 2030, 2029, 2028, 2027, 2026, 2025, 2024, 2023, 2022, 2021]);
  });

  it("is empty when no return fits (born in the future)", () => {
    expect(returnYears("2040-01-01", new Date("2026-03-01T00:00:00Z"))).toEqual([]);
  });
});

describe("solarReturnRequest", () => {
  const birth = { birthDate: "1990-06-15", birthPlace: "Madrid", lat: 40.4, lon: -3.7 };

  it("sends only the birth details by default, so the API picks the current year and the birthplace", () => {
    expect(solarReturnRequest(birth, undefined, null)).toEqual(birth);
  });

  it("adds the year and the place picked", () => {
    expect(solarReturnRequest(birth, 2027, { lat: 51.5, lon: -0.1 })).toEqual({
      ...birth,
      year: 2027,
      returnLat: 51.5,
      returnLon: -0.1,
    });
  });
});

describe("formatReturnMoment", () => {
  it("shows the moment in the zone of the return place", () => {
    const text = formatReturnMoment("2026-06-15T12:30:00Z", "Asia/Tokyo", "en-US");
    expect(text).toContain("June 15, 2026");
    expect(text).toContain("09:30 PM");
  });
});

describe("formatReturnDate", () => {
  it("names the date at the place, not where the reader is", () => {
    // 01:30 on 15 June in Buenos Aires is 04:30Z: still the 14th in Honolulu.
    expect(formatReturnDate("2026-06-15T04:30:00Z", "America/Argentina/Buenos_Aires", "en-US")).toBe("June 15, 2026");
    expect(formatReturnDate("2026-06-15T04:30:00Z", "Pacific/Honolulu", "en-US")).toBe("June 14, 2026");
  });

  it("falls back to UTC for a zone the runtime doesn't know", () => {
    expect(formatReturnDate("2026-06-15T04:30:00Z", "Mars/Olympus", "en-US")).toBe("June 15, 2026");
  });
});
