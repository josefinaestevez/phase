import { describe, expect, it } from "vitest";
import { computeNatalChart } from "./chart";
import { buildNatalSummaryPrompt, natalSummaryCacheKey } from "./summary";

const input = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
};

describe("natalSummaryCacheKey", () => {
  it("ignores the place label and rounds coordinates", () => {
    expect(natalSummaryCacheKey({ ...input, birthPlace: "x", lat: -34.60371 })).toBe(
      natalSummaryCacheKey(input)
    );
    expect(natalSummaryCacheKey({ ...input, birthTime: undefined })).not.toBe(natalSummaryCacheKey(input));
  });
});

describe("buildNatalSummaryPrompt", () => {
  it("lists placements, angles and aspects", () => {
    const chart = computeNatalChart({ ...input, timezone: "America/Argentina/Buenos_Aires" });
    const prompt = buildNatalSummaryPrompt(chart);
    expect(prompt).toMatch(/- Sun in Cancer, house \d+/);
    expect(prompt).toContain("Ascendant in Sagittarius");
    expect(prompt).toMatch(/orb \d/);
    expect(prompt).not.toContain("Buenos Aires");
  });

  it("says when the birth time is unknown", () => {
    const chart = computeNatalChart({ ...input, birthTime: undefined, timezone: "America/Argentina/Buenos_Aires" });
    expect(buildNatalSummaryPrompt(chart)).toContain("Birth time unknown");
  });
});

describe("buildNatalSummaryPrompt without a timezone", () => {
  it("does not claim the birth time is unknown", () => {
    const chart = computeNatalChart({ ...input, timezone: undefined });
    const prompt = buildNatalSummaryPrompt(chart);
    expect(prompt).toContain("Birthplace timezone unknown");
    expect(prompt).not.toContain("Birth time unknown");
  });
});
