import { describe, expect, it } from "vitest";
import { computeSynastry } from "./synastry";
import { synastryOverlay } from "./synastry-overlay";
import type { BirthData } from "@/types";

const timed: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const untimed: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Paris",
  lat: 48.8566,
  lon: 2.3522,
  timezone: "Europe/Paris",
};

describe("synastryOverlay", () => {
  it("places each person's planets in the other's houses only where that chart has houses", () => {
    const overlay = synastryOverlay(computeSynastry(untimed, timed), { houseSystem: "placidus", nodeType: "true" });
    // The second chart has houses: the first person's planets fall in them.
    expect(overlay.aInB).toHaveLength(10);
    for (const { house } of overlay.aInB!) expect(house).toBeGreaterThanOrEqual(1);
    // The first has none, so the second person's planets can't be placed.
    expect(overlay.bInA).toBeUndefined();
  });

  it("follows the house system", () => {
    const reading = computeSynastry(timed, timed);
    const placidus = synastryOverlay(reading, { houseSystem: "placidus", nodeType: "true" });
    const wholeSign = synastryOverlay(reading, { houseSystem: "whole-sign", nodeType: "true" });
    expect(placidus.b.houses?.system).toBe("placidus");
    expect(wholeSign.b.houses?.system).toBe("whole-sign");
    // The same chart twice: every planet sits in its own house.
    expect(placidus.aInB).toEqual(placidus.a.planets.map(({ planet, house }) => ({ planet, house })));
  });

  it("groups the aspects by theme, in the page's order, leaving out empty themes", () => {
    const reading = computeSynastry(timed, untimed);
    const overlay = synastryOverlay(reading, { houseSystem: "placidus", nodeType: "true" });
    const order = ["attraction", "communication", "support", "friction"];
    expect(overlay.themes.map(({ theme }) => order.indexOf(theme))).toEqual(
      [...overlay.themes.map(({ theme }) => order.indexOf(theme))].sort()
    );
    expect(overlay.themes.flatMap(({ aspects }) => aspects)).toHaveLength(reading.aspects.length);
    for (const { theme, aspects } of overlay.themes) {
      expect(aspects.length).toBeGreaterThan(0);
      for (const aspect of aspects) expect(aspect.theme).toBe(theme);
    }
  });
});
