import { describe, expect, it } from "vitest";
import type { BirthData } from "@/types";
import { computeNatalChart, findNatalAspect, findNatalAspects, findNodeContacts, isRetrograde } from "./chart";

const base: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Buenos Aires",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};

describe("computeNatalChart", () => {
  it("returns Sun to Pluto with every house system when the birth time is known", () => {
    const chart = computeNatalChart({ ...base, birthTime: "08:15" });
    expect(chart.planets.map((p) => p.planet)).toEqual([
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
    ]);
    expect(chart.birthTimeKnown).toBe(true);
    expect(chart.angles).toBeDefined();
    expect(Object.keys(chart.houses ?? {}).sort()).toEqual([
      "equal",
      "koch",
      "placidus",
      "porphyry",
      "regiomontanus",
      "whole-sign",
    ]);
    for (const houses of Object.values(chart.houses!)) {
      expect(houses.fallback).toBe(false);
      expect(houses.cusps).toHaveLength(12);
    }
  });

  it("hides houses and angles without a birth time and casts for local noon", () => {
    const chart = computeNatalChart(base);
    expect(chart.birthTimeKnown).toBe(false);
    expect(chart.angles).toBeUndefined();
    expect(chart.houses).toBeUndefined();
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

  it("uses wider orbs with the Sun or Moon", () => {
    expect(findNatalAspect({ planet: "Sun", longitude: 0 }, { planet: "Mars", longitude: 99.5 })).toEqual({
      type: "square",
      orb: 9.5,
    });
    expect(findNatalAspect({ planet: "Venus", longitude: 0 }, { planet: "Mars", longitude: 99.5 })).toBeNull();
    expect(findNatalAspect({ planet: "Moon", longitude: 0 }, { planet: "Mars", longitude: 66.5 })).toEqual({
      type: "sextile",
      orb: 6.5,
    });
    expect(findNatalAspect({ planet: "Venus", longitude: 0 }, { planet: "Mars", longitude: 66.5 })).toBeNull();
  });

  it("ignores pairs that are out of orb", () => {
    expect(
      findNatalAspects([
        { planet: "Sun", longitude: 0 },
        { planet: "Moon", longitude: 40 },
      ])
    ).toEqual([]);
  });
});

describe("lunar nodes", () => {
  it("returns true and mean nodes with the South Node opposite the North Node", () => {
    const chart = computeNatalChart({ ...base, birthTime: "08:15" });
    for (const type of ["true", "mean"] as const) {
      const { north, south } = chart.nodes[type];
      expect(Math.abs(((south - north + 360) % 360) - 180)).toBeLessThan(1e-9);
    }
    // The true node oscillates around the mean node by at most ~1.7°.
    const gap = Math.abs(chart.nodes.true.north - chart.nodes.mean.north) % 360;
    expect(Math.min(gap, 360 - gap)).toBeLessThan(2);
  });
});

describe("findNodeContacts", () => {
  it("finds conjunctions to either node within the node orb", () => {
    const contacts = findNodeContacts(
      [
        { planet: "Sun", longitude: 12 },
        { planet: "Moon", longitude: 188 },
        { planet: "Mars", longitude: 100 },
        { planet: "Venus", longitude: 16 },
      ],
      10
    );
    expect(contacts.map((c) => [c.id, c.orb])).toEqual([
      ["Sun-conjunction-North Node", 2],
      ["Moon-conjunction-South Node", 2],
    ]);
  });
});
