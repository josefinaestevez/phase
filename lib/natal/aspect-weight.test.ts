import { describe, expect, it } from "vitest";
import { angleContactWeight, aspectWeight, isGenerational, MAX_ASPECT_WEIGHT } from "./aspect-weight";
import { comparisonOrb, natalOrb } from "./orbs";

describe("aspectWeight", () => {
  it("weighs the planets, the aspect and how tight it is", () => {
    expect(aspectWeight("Sun", "Moon", { type: "conjunction", orb: 0 }, comparisonOrb)).toBe(MAX_ASPECT_WEIGHT);
    // At the edge of its orb an aspect counts half.
    expect(aspectWeight("Sun", "Moon", { type: "conjunction", orb: 6 }, comparisonOrb)).toBe(MAX_ASPECT_WEIGHT / 2);
    const trine = { type: "trine", orb: 1 } as const;
    expect(aspectWeight("Sun", "Moon", trine, comparisonOrb)).toBeGreaterThan(
      aspectWeight("Jupiter", "Mercury", trine, comparisonOrb)
    );
    expect(aspectWeight("Venus", "Mars", { type: "conjunction", orb: 1 }, comparisonOrb)).toBeGreaterThan(
      aspectWeight("Venus", "Mars", { type: "sextile", orb: 1 }, comparisonOrb)
    );
  });

  it("measures tightness against the orbs it is given", () => {
    const square = { type: "square", orb: 4 } as const;
    // 4° is near the edge of a 5° comparison orb but well inside an 8° natal one.
    expect(aspectWeight("Venus", "Mars", square, natalOrb)).toBeGreaterThan(
      aspectWeight("Venus", "Mars", square, comparisonOrb)
    );
    // Past the orb it never drops below half.
    expect(aspectWeight("Venus", "Mars", { type: "square", orb: 9 }, comparisonOrb)).toBeCloseTo(8 * 0.85 * 0.5);
  });
});

describe("angleContactWeight", () => {
  it("weighs an angle as much as the Sun", () => {
    expect(angleContactWeight("Moon", { orb: 0 }, 6)).toBe(MAX_ASPECT_WEIGHT);
    // On the angle or opposite it (on the Descendant or IC), it weighs as a conjunction.
    expect(angleContactWeight("Venus", { orb: 2 }, 5)).toBe(
      aspectWeight("Venus", "Sun", { type: "conjunction", orb: 2 }, () => 5)
    );
  });
});

describe("isGenerational", () => {
  it("is true only between two outer planets", () => {
    expect(isGenerational("Neptune", "Pluto")).toBe(true);
    expect(isGenerational("Pluto", "Pluto")).toBe(true);
    expect(isGenerational("Saturn", "Pluto")).toBe(false);
    expect(isGenerational("Sun", "Uranus")).toBe(false);
  });
});
