import { describe, expect, it } from "vitest";
import { chartView, DEFAULT_SETTINGS } from "@/lib/natal/view";
import { computeSolarReturn } from "./solar-return";
import { compareWithBirthChart } from "./solar-return-comparison";
import { returnOverlay } from "./solar-return-overlay";
import { buildSolarReturnSummaryPrompt, solarReturnSummaryCacheKey } from "./solar-return-summary";
import type { BirthData, ChartSettings } from "@/types";

const birth: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const home = { lat: -34.6037, lon: -58.3816 };

const view = (place: typeof home | null = home, settings: ChartSettings = DEFAULT_SETTINGS) =>
  chartView(computeSolarReturn(birth, 2025, place).chart, settings);
const key = (year = 2025, place: typeof home | null = home, settings: ChartSettings = DEFAULT_SETTINGS) =>
  solarReturnSummaryCacheKey(birth, year, place, view(place, settings));

describe("solarReturnSummaryCacheKey", () => {
  it("keys on the year, the place and the house system used", () => {
    expect(key(2026)).not.toBe(key());
    expect(key(2025, { lat: 48.8566, lon: 2.3522 })).not.toBe(key());
    expect(key(2025, home, { houseSystem: "koch", nodeType: "true" })).not.toBe(key());
  });

  it("ignores the place label and rounds coordinates", () => {
    expect(solarReturnSummaryCacheKey({ ...birth, birthPlace: "x" }, 2025, home, view())).toBe(key());
    expect(key(2025, { lat: -34.60371, lon: -58.38161 })).toBe(key());
  });

  it("keys on language and wording", () => {
    expect(solarReturnSummaryCacheKey(birth, 2025, home, view(), "es")).not.toBe(key());
    expect(solarReturnSummaryCacheKey(birth, 2025, home, view(), "en", false)).not.toBe(key());
  });

  it("shares an entry for returns without a place", () => {
    expect(key(2025, null)).toBe(key(2025, null, { houseSystem: "koch", nodeType: "true" }));
  });
});

describe("buildSolarReturnSummaryPrompt", () => {
  it("lists the year, placements and aspects, with angles only when there is a place", () => {
    const prompt = buildSolarReturnSummaryPrompt(view(), 2025);
    expect(prompt).toContain("2025");
    expect(prompt).toMatch(/- Sun in Cancer, house \d+/);
    expect(prompt).toContain("Ascendant in");
    expect(prompt).toMatch(/orb \d/);
    expect(buildSolarReturnSummaryPrompt(view(null), 2025)).not.toContain("Ascendant in");
  });

  it("words the prompt for whoever the details are for", () => {
    expect(buildSolarReturnSummaryPrompt(view(), 2025)).toContain("The reader's solar return");
    expect(buildSolarReturnSummaryPrompt(view(), 2025, false)).toContain("This person's solar return");
  });

  it("reads the year against the birth chart when given the comparison", () => {
    const solarReturn = computeSolarReturn(birth, 2025, home);
    const shown = view();
    const overlay = returnOverlay(shown, compareWithBirthChart(birth, solarReturn.chart), DEFAULT_SETTINGS);
    const prompt = buildSolarReturnSummaryPrompt(shown, 2025, true, overlay);
    expect(prompt).toContain("Against the birth chart:");
    expect(prompt).toMatch(/The year's focus: the Sun in house \d+ of the solar return chart/);
    expect(prompt).toMatch(/Ascendant falls in house \d+ of the birth chart, its Midheaven in house \d+/);
    expect(prompt).toMatch(/Moon in house \d+/);
    expect(prompt).toMatch(/- solar return \w+ \w+ birth \w+ \(orb \d/);
    expect(buildSolarReturnSummaryPrompt(shown, 2025)).not.toContain("Against the birth chart");

    const untimed = { ...birth, birthTime: undefined };
    const untimedReturn = computeSolarReturn(untimed, 2025, home);
    const untimedView = chartView(untimedReturn.chart, DEFAULT_SETTINGS);
    const noHouses = returnOverlay(untimedView, compareWithBirthChart(untimed, untimedReturn.chart), DEFAULT_SETTINGS);
    expect(buildSolarReturnSummaryPrompt(untimedView, 2025, true, noHouses)).toContain("The birth chart has no houses");
  });

  it("never includes place names", () => {
    expect(buildSolarReturnSummaryPrompt(view(), 2025)).not.toContain("Buenos Aires");
  });
});
