import { describe, expect, it } from "vitest";
import { computeNatalChart } from "@/lib/natal/chart";
import { computeSolarReturn } from "./solar-return";
import { compareWithBirthChart, findCrossAspects } from "./solar-return-comparison";
import type { BirthData } from "@/types";

const birth: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};

describe("findCrossAspects", () => {
  it("pairs each return planet with each birth planet, with the comparison orbs", () => {
    const aspects = findCrossAspects(
      [
        { planet: "Mars", longitude: 200 },
        { planet: "Venus", longitude: 0 },
      ],
      [
        { planet: "Moon", longitude: 5.5 }, // Venus–Moon conjunction, within the 6° luminary orb
        { planet: "Saturn", longitude: 354.5 }, // Venus–Saturn, outside the 5° orb
        { planet: "Jupiter", longitude: 110.5 }, // Mars–Jupiter square, 0.5° orb
      ]
    );
    expect(aspects).toEqual([
      {
        id: "return-Mars-square-natal-Jupiter",
        returnPlanet: "Mars",
        natalPlanet: "Jupiter",
        aspect: { type: "square", orb: 0.5 },
      },
      {
        id: "return-Venus-conjunction-natal-Moon",
        returnPlanet: "Venus",
        natalPlanet: "Moon",
        aspect: { type: "conjunction", orb: 5.5 },
      },
    ]);
  });

  it("keeps sextiles tighter", () => {
    expect(findCrossAspects([{ planet: "Venus", longitude: 0 }], [{ planet: "Mars", longitude: 63.5 }])).toEqual([]);
    expect(findCrossAspects([{ planet: "Venus", longitude: 0 }], [{ planet: "Mars", longitude: 62.5 }])).toHaveLength(
      1
    );
  });
});

describe("compareWithBirthChart", () => {
  const solarReturn = computeSolarReturn(birth, 2025, { lat: birth.lat!, lon: birth.lon! });
  const comparison = compareWithBirthChart(birth, solarReturn.chart);

  it("includes the birth chart as /api/chart casts it", () => {
    expect(comparison.natal).toEqual(computeNatalChart(birth));
  });

  it("leaves out the return Sun on the birth Sun, which is always exact, and sorts tightest first", () => {
    expect(comparison.aspects.some((a) => a.returnPlanet === "Sun" && a.natalPlanet === "Sun")).toBe(false);
    const orbs = comparison.aspects.map((a) => a.aspect.orb);
    expect(orbs).toEqual([...orbs].sort((a, b) => a - b));
    expect(comparison.aspects.length).toBeGreaterThan(0);
  });
});
