import { describe, expect, it } from "vitest";
import { computeSynastry, findSynastryAspects, synastryTheme, SYNASTRY_THEMES } from "./synastry";
import type { BirthData } from "@/types";

const ana: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const leo: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Paris",
  lat: 48.8566,
  lon: 2.3522,
  timezone: "Europe/Paris",
};

describe("synastryTheme", () => {
  it.each([
    ["Mercury", "Saturn", "square", "communication"],
    ["Mars", "Mercury", "trine", "communication"],
    ["Venus", "Mars", "square", "attraction"],
    ["Mars", "Venus", "opposition", "attraction"],
    ["Sun", "Moon", "square", "attraction"],
    ["Venus", "Moon", "trine", "attraction"],
    ["Venus", "Venus", "conjunction", "attraction"],
    ["Mars", "Sun", "conjunction", "attraction"],
    ["Moon", "Mars", "square", "friction"],
    ["Venus", "Saturn", "trine", "support"],
    ["Sun", "Saturn", "opposition", "friction"],
    ["Jupiter", "Moon", "sextile", "support"],
    ["Jupiter", "Sun", "conjunction", "support"],
    ["Saturn", "Moon", "conjunction", "friction"],
    ["Mars", "Mars", "conjunction", "friction"],
  ] as const)("reads %s–%s %s as %s", (a, b, type, theme) => {
    expect(synastryTheme(a, b, type)).toBe(theme);
    // Whose planet is whose doesn't change the theme.
    expect(synastryTheme(b, a, type)).toBe(theme);
  });

  it("lists every theme once, in the page's order", () => {
    expect(SYNASTRY_THEMES).toEqual(["attraction", "communication", "support", "friction"]);
  });
});

describe("findSynastryAspects", () => {
  it("pairs each of the first person's planets with each of the second's, with the comparison orbs, tightest first", () => {
    const aspects = findSynastryAspects(
      [
        { planet: "Venus", longitude: 10 },
        { planet: "Saturn", longitude: 230 }, // nothing close
      ],
      [
        { planet: "Mars", longitude: 190.5 }, // opposite Venus, 0.5°
        { planet: "Sun", longitude: 13 }, // conjunct Venus, 3°
        { planet: "Venus", longitude: 15.5 }, // conjunct Venus, 5.5°: over the 5° orb
      ]
    );
    expect(aspects).toEqual([
      {
        id: "a-Venus-opposition-b-Mars",
        planetA: "Venus",
        planetB: "Mars",
        aspect: { type: "opposition", orb: 0.5 },
        theme: "attraction",
      },
      {
        id: "a-Venus-conjunction-b-Sun",
        planetA: "Venus",
        planetB: "Sun",
        aspect: { type: "conjunction", orb: 3 },
        theme: "attraction",
      },
    ]);
  });

  it("keeps the Sun to the Sun, which a solar return leaves out", () => {
    expect(findSynastryAspects([{ planet: "Sun", longitude: 100 }], [{ planet: "Sun", longitude: 102 }])).toHaveLength(
      1
    );
  });
});

describe("computeSynastry", () => {
  it("casts both charts and the aspects between them", () => {
    const reading = computeSynastry(ana, leo);
    expect(reading.a.planets).toHaveLength(10);
    expect(reading.a.houses).toBeDefined();
    // No birth time: no houses for the second chart.
    expect(reading.b.houses).toBeUndefined();
    expect(reading.b.birthTimeKnown).toBe(false);
    expect(reading.aspects.length).toBeGreaterThan(0);
    const orbs = reading.aspects.map(({ aspect }) => aspect.orb);
    expect(orbs).toEqual([...orbs].sort((x, y) => x - y));
    for (const { theme } of reading.aspects) expect(SYNASTRY_THEMES).toContain(theme);
  });

  it("gives the same aspects, mirrored, with the two people swapped", () => {
    const forward = computeSynastry(ana, leo).aspects.map(
      ({ planetA, planetB, aspect, theme }) => `${planetA}|${planetB}|${aspect.type}|${aspect.orb}|${theme}`
    );
    const back = computeSynastry(leo, ana).aspects.map(
      ({ planetA, planetB, aspect, theme }) => `${planetB}|${planetA}|${aspect.type}|${aspect.orb}|${theme}`
    );
    expect(back.sort()).toEqual(forward.sort());
  });
});
