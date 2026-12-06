import { describe, expect, it } from "vitest";
import { NATAL_ORBS, natalOrb } from "./orbs";

describe("natalOrb", () => {
  it("widens orbs when the Sun or Moon is involved", () => {
    expect(natalOrb("conjunction", "Sun", "Mars")).toBe(10);
    expect(natalOrb("square", "Venus", "Moon")).toBe(10);
    expect(natalOrb("trine", "Sun", "Moon")).toBe(10);
    expect(natalOrb("opposition", "Moon", "Pluto")).toBe(10);
    expect(natalOrb("sextile", "Sun", "Jupiter")).toBe(7);
  });

  it("keeps the standard orbs between other planets", () => {
    expect(natalOrb("conjunction", "Mars", "Venus")).toBe(8);
    expect(natalOrb("opposition", "Saturn", "Uranus")).toBe(8);
    expect(natalOrb("sextile", "Mercury", "Neptune")).toBe(6);
  });

  it("never lets two aspect windows overlap", () => {
    const windows = (Object.entries(NATAL_ORBS) as [string, { luminary: number }][]).map(([type, orb]) => ({
      type,
      orb: orb.luminary,
    }));
    const angles: Record<string, number> = { conjunction: 0, sextile: 60, square: 90, trine: 120, opposition: 180 };
    const sorted = windows.sort((a, b) => angles[a.type] - angles[b.type]);
    for (let i = 1; i < sorted.length; i++) {
      expect(angles[sorted[i - 1].type] + sorted[i - 1].orb).toBeLessThan(angles[sorted[i].type] - sorted[i].orb);
    }
  });
});
