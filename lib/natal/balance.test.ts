import { describe, expect, it } from "vitest";
import {
  chartBalance,
  combineBalances,
  complementaryElements,
  dominant,
  ELEMENTS,
  missing,
  MODALITIES,
  signElement,
  signModality,
  type Balance,
} from "./balance";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import type { ChartView, Planet } from "@/types";

const PLANETS: Planet[] = [
  "Sun",
  "Moon",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
];

/** A chart view with the planets at these longitudes, and an Ascendant when given. */
function chart(longitudes: number[], ascendant?: number): ChartView {
  return {
    planets: PLANETS.map((planet, i) => ({ planet, longitude: longitudes[i] })),
    birthTimeKnown: ascendant !== undefined,
    ...(ascendant !== undefined && { angles: { ascendant, midheaven: 0 } }),
  } as unknown as ChartView;
}

describe("signs", () => {
  it("gives each sign its element and modality", () => {
    expect(ZODIAC_SIGNS.map(signElement).slice(0, 4)).toEqual(["fire", "earth", "air", "water"]);
    expect(signElement("Pisces")).toBe("water");
    expect(signElement("Sagittarius")).toBe("fire");
    expect(signModality("Aries")).toBe("cardinal");
    expect(signModality("Scorpio")).toBe("fixed");
    expect(signModality("Pisces")).toBe("mutable");
    for (const element of ELEMENTS) expect(ZODIAC_SIGNS.filter((s) => signElement(s) === element)).toHaveLength(3);
    for (const modality of MODALITIES) expect(ZODIAC_SIGNS.filter((s) => signModality(s) === modality)).toHaveLength(4);
  });
});

describe("chartBalance", () => {
  // Sun in Aries, Moon in Cancer, the rest in Taurus.
  const longitudes = [5, 95, 40, 40, 40, 40, 40, 40, 40, 40];

  it("counts the Sun and Moon twice and the other planets once", () => {
    const balance = chartBalance(chart(longitudes));
    expect(balance.total).toBe(12);
    expect(balance.elements).toEqual({ fire: 2, earth: 8, air: 0, water: 2 });
    expect(balance.modalities).toEqual({ cardinal: 4, fixed: 8, mutable: 0 });
  });

  it("adds the Ascendant twice, only with a birth time", () => {
    const balance = chartBalance(chart(longitudes, 200)); // Libra rising
    expect(balance.total).toBe(14);
    expect(balance.elements.air).toBe(2);
    expect(balance.modalities.cardinal).toBe(6);
  });

  it("counts a planet by the sign the page shows, rounded to the arcminute", () => {
    // 29°59.76′ Aries shows as 0°00′ Taurus.
    const balance = chartBalance(chart([29.996, 95, 40, 40, 40, 40, 40, 40, 40, 40]));
    expect(balance.elements.fire).toBe(0);
    expect(balance.elements.earth).toBe(10);
  });

  it("adds two charts together", () => {
    const a = chartBalance(chart(longitudes));
    const both = combineBalances(a, chartBalance(chart(longitudes, 200)));
    expect(both.total).toBe(26);
    expect(both.elements.earth).toBe(16);
  });
});

describe("dominant and missing", () => {
  it("names every key on a tie, in order, and none when all are empty", () => {
    const counts = { fire: 4, earth: 1, air: 4, water: 0 };
    expect(dominant(counts, ELEMENTS)).toEqual(["fire", "air"]);
    expect(missing(counts, ELEMENTS)).toEqual(["water"]);
    expect(dominant({ fire: 0, earth: 0, air: 0, water: 0 }, ELEMENTS)).toEqual([]);
  });
});

describe("complementaryElements", () => {
  const balance = (elements: Balance["elements"]): Balance => ({
    elements,
    modalities: { cardinal: 0, fixed: 0, mutable: 0 },
    total: Object.values(elements).reduce((sum, n) => sum + n, 0),
  });

  it("finds what one has plenty of and the other little of, either way round", () => {
    const fiery = balance({ fire: 6, earth: 2, air: 3, water: 1 });
    const watery = balance({ fire: 1, earth: 2, air: 2, water: 9 });
    expect(complementaryElements(fiery, watery)).toEqual([
      { element: "fire", plenty: "a" },
      { element: "water", plenty: "b" },
    ]);
    expect(complementaryElements(fiery, fiery)).toEqual([]);
  });
});
