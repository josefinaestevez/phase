import { describe, expect, it } from "vitest";
import { computeNatalChart } from "./chart";
import { buildNatalSummaryPrompt, natalSummaryCacheKey } from "./summary";
import { chartView, DEFAULT_SETTINGS } from "./view";
import type { ChartSettings, TransitRequest } from "@/types";

const input = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
};

describe("natalSummaryCacheKey", () => {
  const view = (i: TransitRequest, settings: ChartSettings = DEFAULT_SETTINGS) =>
    chartView(
      computeNatalChart({
        ...i,
        timezone: i.lat != null && i.lat > 60 ? "Europe/Oslo" : "America/Argentina/Buenos_Aires",
      }),
      settings
    );
  const key = (i: TransitRequest, settings: ChartSettings = DEFAULT_SETTINGS) =>
    natalSummaryCacheKey(i, view(i, settings));

  it("ignores the place label and rounds coordinates", () => {
    expect(key({ ...input, birthPlace: "x", lat: -34.60371 })).toBe(key(input));
    expect(key({ ...input, birthTime: undefined })).not.toBe(key(input));
  });

  it("includes the house system used and the node type", () => {
    expect(key(input, { houseSystem: "koch", nodeType: "true" })).not.toBe(key(input));
    expect(key(input, { houseSystem: "placidus", nodeType: "mean" })).not.toBe(key(input));
  });

  it("shares entries when the system used is the same", () => {
    const noTime = { ...input, birthTime: undefined };
    expect(key(noTime, { houseSystem: "koch", nodeType: "true" })).toBe(key(noTime));
    const tromso = { birthDate: "2000-01-01", birthTime: "12:00", birthPlace: "Tromsø", lat: 69.6492, lon: 18.9553 };
    const wholeSign = key(tromso, { houseSystem: "whole-sign", nodeType: "true" });
    expect(key(tromso, { houseSystem: "placidus", nodeType: "true" })).toBe(wholeSign);
    expect(key(tromso, { houseSystem: "koch", nodeType: "true" })).toBe(wholeSign);
    expect(key(tromso, { houseSystem: "porphyry", nodeType: "true" })).not.toBe(wholeSign);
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
