import { describe, expect, it } from "vitest";
import { computeNatalChart } from "./chart";
import { buildNatalSummaryPrompt, natalSummaryCacheKey } from "./summary";
import { chartView, DEFAULT_SETTINGS } from "./view";
import type { TransitRequest } from "@/types";

const input = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
};

describe("natalSummaryCacheKey", () => {
  it("ignores the place label and rounds coordinates", () => {
    const key = (i: TransitRequest) => natalSummaryCacheKey(i, DEFAULT_SETTINGS);
    expect(key({ ...input, birthPlace: "x", lat: -34.60371 })).toBe(key(input));
    expect(key({ ...input, birthTime: undefined })).not.toBe(key(input));
  });

  it("includes the house system and node type", () => {
    const base = natalSummaryCacheKey(input, DEFAULT_SETTINGS);
    expect(natalSummaryCacheKey(input, { houseSystem: "koch", nodeType: "true" })).not.toBe(base);
    expect(natalSummaryCacheKey(input, { houseSystem: "placidus", nodeType: "mean" })).not.toBe(base);
  });
});

describe("buildNatalSummaryPrompt", () => {
  it("lists placements, angles and aspects", () => {
    const chart = computeNatalChart({ ...input, timezone: "America/Argentina/Buenos_Aires" });
    const prompt = buildNatalSummaryPrompt(chartView(chart, DEFAULT_SETTINGS));
    expect(prompt).toContain("House system: placidus.");
    expect(prompt).toMatch(/- True North Node in \w+, house \d+/);
    const koch = buildNatalSummaryPrompt(chartView(chart, { houseSystem: "koch", nodeType: "mean" }));
    expect(koch).toContain("House system: koch.");
    expect(koch).toContain("Mean North Node");
    expect(prompt).toMatch(/- Sun in Cancer, house \d+/);
    expect(prompt).toContain("Ascendant in Sagittarius");
    expect(prompt).toMatch(/orb \d/);
    expect(prompt).not.toContain("Buenos Aires");
  });

  it("says when the birth time is unknown", () => {
    const chart = computeNatalChart({ ...input, birthTime: undefined, timezone: "America/Argentina/Buenos_Aires" });
    expect(buildNatalSummaryPrompt(chartView(chart, DEFAULT_SETTINGS))).toContain("Birth time unknown");
  });
});

describe("buildNatalSummaryPrompt without a timezone", () => {
  it("does not claim the birth time is unknown", () => {
    const chart = computeNatalChart({ ...input, timezone: undefined });
    const prompt = buildNatalSummaryPrompt(chartView(chart, DEFAULT_SETTINGS));
    expect(prompt).toContain("Birthplace timezone unknown");
    expect(prompt).not.toContain("Birth time unknown");
  });
});
