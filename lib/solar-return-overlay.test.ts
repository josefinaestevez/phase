import { describe, expect, it } from "vitest";
import { houseOf } from "@/lib/natal/angles";
import { chartView, DEFAULT_SETTINGS } from "@/lib/natal/view";
import { computeSolarReturn } from "./solar-return";
import { compareWithBirthChart } from "./solar-return-comparison";
import { returnOverlay } from "./solar-return-overlay";
import type { BirthData, ChartSettings } from "@/types";

const birth: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const madrid = { lat: 40.4168, lon: -3.7038 };

function overlay(details: BirthData, place: typeof madrid | null = madrid, settings: ChartSettings = DEFAULT_SETTINGS) {
  const solarReturn = computeSolarReturn(details, 2025, place);
  const view = chartView(solarReturn.chart, settings);
  return { view, overlay: returnOverlay(view, compareWithBirthChart(details, solarReturn.chart), settings) };
}

describe("returnOverlay", () => {
  it("places the return's angles and planets in the birth chart's houses, for the settings shown", () => {
    const { view, overlay: shown } = overlay(birth);
    const cusps = shown.natal.houses!.cusps;
    expect(shown.natal.houses?.system).toBe("placidus");
    expect(shown.anglesInNatal).toEqual({
      ascendant: houseOf(view.angles!.ascendant, cusps),
      midheaven: houseOf(view.angles!.midheaven, cusps),
    });
    expect(shown.planetsInNatal).toHaveLength(10);
    for (const { planet, house } of shown.planetsInNatal!) {
      expect(house).toBe(houseOf(view.planets.find((p) => p.planet === planet)!.longitude, cusps));
    }
    const wholeSign = overlay(birth, madrid, { houseSystem: "whole-sign", nodeType: "true" }).overlay;
    expect(wholeSign.natal.houses?.system).toBe("whole-sign");
  });

  it("reads the year's focus from the return Sun in the return's own houses", () => {
    const { view, overlay: shown } = overlay(birth);
    expect(shown.focusHouse).toBe(view.planets.find((p) => p.planet === "Sun")!.house);
  });

  it("has no birth chart houses without a birth time, and no focus or angles without a return place", () => {
    const untimed = overlay({ ...birth, birthTime: undefined }).overlay;
    expect(untimed.planetsInNatal).toBeUndefined();
    expect(untimed.anglesInNatal).toBeUndefined();
    expect(untimed.focusHouse).toBeDefined();

    const placeless = overlay(birth, null).overlay;
    expect(placeless.focusHouse).toBeUndefined();
    expect(placeless.anglesInNatal).toBeUndefined();
    expect(placeless.planetsInNatal).toHaveLength(10);
  });
});
