import { Body } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  buildBirthDate,
  findAspect,
  getAngularDifference,
  getEclipticLongitude,
} from "./ephemeris-provider";

describe("getAngularDifference", () => {
  it("returns the shortest arc between two longitudes", () => {
    expect(getAngularDifference(10, 70)).toBe(60);
    expect(getAngularDifference(350, 10)).toBe(20);
    expect(getAngularDifference(0, 180)).toBe(180);
  });

  it("is symmetric", () => {
    expect(getAngularDifference(300, 30)).toBe(getAngularDifference(30, 300));
  });
});

describe("findAspect", () => {
  it("detects a conjunction across the 0° Aries boundary", () => {
    expect(findAspect(359, 1)).toEqual({ type: "conjunction", orb: 2 });
  });

  it("detects aspects within orb and reports the orb", () => {
    expect(findAspect(0, 93)).toEqual({ type: "square", orb: 3 });
    expect(findAspect(10, 245)).toEqual({ type: "trine", orb: 5 });
    expect(findAspect(0, 184.5)).toEqual({ type: "opposition", orb: 4.5 });
  });

  it("uses the tighter sextile orb", () => {
    expect(findAspect(0, 66)).toEqual({ type: "sextile", orb: 6 });
    expect(findAspect(0, 67)).toBeNull();
  });

  it("returns null when no aspect is in orb", () => {
    expect(findAspect(0, 40)).toBeNull();
  });
});

describe("buildBirthDate", () => {
  const base = { birthDate: "1990-06-15", birthPlace: "Somewhere" };

  it("defaults to local noon at the birthplace without a birth time", () => {
    const date = buildBirthDate({ ...base, timezone: "America/New_York" });
    expect(date.toISOString()).toBe("1990-06-15T16:00:00.000Z");
  });

  it("defaults to noon UTC without a birth time or timezone", () => {
    expect(buildBirthDate(base).toISOString()).toBe("1990-06-15T12:00:00.000Z");
  });

  it("converts the birth time using the birthplace timezone", () => {
    const date = buildBirthDate({ ...base, birthTime: "14:30", timezone: "Asia/Kolkata" });
    expect(date.toISOString()).toBe("1990-06-15T09:00:00.000Z");
  });

  it("applies the daylight saving offset in effect at birth", () => {
    const date = buildBirthDate({ ...base, birthTime: "08:00", timezone: "America/St_Johns" });
    expect(date.toISOString()).toBe("1990-06-15T10:30:00.000Z");
  });
});

describe("getEclipticLongitude", () => {
  it("places the Sun at 0° at the March 2024 equinox", () => {
    const longitude = getEclipticLongitude(Body.Sun, new Date("2024-03-20T03:06:00Z"));
    const distanceFromZero = Math.min(longitude, 360 - longitude);
    expect(distanceFromZero).toBeLessThan(0.1);
  });

  it("places the Sun at 90° at the June 2024 solstice", () => {
    const longitude = getEclipticLongitude(Body.Sun, new Date("2024-06-20T20:51:00Z"));
    expect(longitude).toBeCloseTo(90, 1);
  });
});
