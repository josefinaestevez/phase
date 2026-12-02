import { describe, expect, it } from "vitest";
import type { BirthData } from "@/types";
import { computeNatalChart, findNatalAspects, isRetrograde } from "./chart";

const base: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Buenos Aires",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};

describe("computeNatalChart", () => {
  it("returns Sun to Pluto with houses and angles when the birth time is known", () => {
    const chart = computeNatalChart({ ...base, birthTime: "08:15" });
    expect(chart.planets.map((p) => p.planet)).toEqual([
      "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
    ]);
    expect(chart.birthTimeKnown).toBe(true);
    expect(chart.angles).toBeDefined();
    expect(chart.houses?.system).toBe("placidus");
    expect(chart.houses?.cusps).toHaveLength(12);
    for (const planet of chart.planets) {
      expect(planet.house).toBeGreaterThanOrEqual(1);
      expect(planet.house).toBeLessThanOrEqual(12);
    }
  });

  it("hides houses and angles without a birth time and casts for local noon", () => {
    const chart = computeNatalChart(base);
    expect(chart.birthTimeKnown).toBe(false);
    expect(chart.angles).toBeUndefined();
    expect(chart.houses).toBeUndefined();
    expect(chart.planets.every((p) => p.house === undefined)).toBe(true);
    expect(chart.calculatedFor).toBe("1990-06-15T15:00:00.000Z");
  });

  it("hides houses when the birthplace timezone could not be resolved", () => {
    const chart = computeNatalChart({ ...base, birthTime: "08:15", timezone: undefined });
    expect(chart.houses).toBeUndefined();
  });
});

describe("isRetrograde", () => {
  it("never flags the Sun or Moon", () => {
    const date = new Date("2024-04-10T00:00:00Z");
    expect(isRetrograde("Sun", date)).toBe(false);
    expect(isRetrograde("Moon", date)).toBe(false);
  });

  it("flags Mercury during its April 2024 retrograde and not after it", () => {
    // Mercury was retrograde from 1 April to 25 April 2024.
    expect(isRetrograde("Mercury", new Date("2024-04-10T00:00:00Z"))).toBe(true);
    expect(isRetrograde("Mercury", new Date("2024-05-10T00:00:00Z"))).toBe(false);
  });
});

describe("findNatalAspects", () => {
  it("pairs each planet once, tightest orb first", () => {
    const aspects = findNatalAspects([
      { planet: "Sun", longitude: 10 },
      { planet: "Moon", longitude: 103 },
      { planet: "Mars", longitude: 189 },
      { planet: "Venus", longitude: 40 },
    ]);
    expect(aspects.map((a) => [a.id, a.aspect.orb])).toEqual([
      ["Sun-opposition-Mars", 1],
      ["Sun-square-Moon", 3],
      ["Moon-sextile-Venus", 3],
      ["Moon-square-Mars", 4],
    ]);
  });

  it("ignores pairs that are out of orb", () => {
    expect(findNatalAspects([
      { planet: "Sun", longitude: 0 },
      { planet: "Moon", longitude: 40 },
    ])).toEqual([]);
  });
});
