import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Transit } from "@/types";

const { generateJson } = vi.hoisted(() => ({ generateJson: vi.fn() }));
vi.mock("@/lib/gemini", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/gemini")>()),
  generateJson,
}));

import {
  SYSTEM_PROMPT,
  buildSummaryPrompt,
  generateSummary,
  msUntilEndOfDay,
  summaryCacheKey,
} from "./summary";

const position = { planet: "Sun", longitude: 10, sign: "Aries", degreeInSign: 10 } as const;

function transit(overrides: Partial<Transit> = {}): Transit {
  return {
    id: "Mercury-sextile-Saturn",
    transitPlanet: "Mercury",
    natalPlanet: "Saturn",
    aspect: { type: "sextile", orb: 0.3 },
    intensity: "strong",
    label: "LABEL_TEXT",
    description: "DESCRIPTION_TEXT",
    transitPosition: position,
    natalPosition: position,
    ...overrides,
  };
}

beforeEach(() => {
  generateJson.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("buildSummaryPrompt", () => {
  it("lists each transit from its structured fields only", () => {
    const prompt = buildSummaryPrompt([transit()]);
    expect(prompt).toContain("- Mercury sextile natal Saturn (orb 0.3°, strong)");
    expect(prompt).not.toContain("LABEL_TEXT");
    expect(prompt).not.toContain("DESCRIPTION_TEXT");
  });

  it("caps the number of transits", () => {
    const prompt = buildSummaryPrompt(Array.from({ length: 12 }, () => transit()));
    expect(prompt.match(/^- /gm)).toHaveLength(8);
  });
});

describe("generateSummary", () => {
  const summary = { headline: "h", summary: "s", themes: ["t"], gentle_suggestion: "g" };

  it("sends the system prompt and returns the parsed summary", async () => {
    generateJson.mockResolvedValueOnce(summary);
    await expect(generateSummary([transit()])).resolves.toEqual(summary);
    expect(generateJson).toHaveBeenCalledWith(
      expect.objectContaining({ systemInstruction: SYSTEM_PROMPT })
    );
  });

  it("retries once on off-schema output", async () => {
    generateJson.mockResolvedValueOnce({ nope: true }).mockResolvedValueOnce(summary);
    await expect(generateSummary([transit()])).resolves.toEqual(summary);
    expect(generateJson).toHaveBeenCalledTimes(2);
  });

  it("shares one overall deadline across the retry", async () => {
    generateJson.mockResolvedValueOnce({ nope: true }).mockResolvedValueOnce(summary);
    const before = Date.now();
    await generateSummary([transit()]);
    const [[first], [second]] = generateJson.mock.calls;
    expect(first.deadline).toBe(second.deadline);
    expect(first.deadline).toBeGreaterThanOrEqual(before + 18_000);
    expect(first.deadline).toBeLessThanOrEqual(Date.now() + 18_000);
  });

  it("gives up after a second bad response", async () => {
    generateJson.mockRejectedValue(new SyntaxError("bad json"));
    await expect(generateSummary([transit()])).rejects.toThrow(SyntaxError);
    expect(generateJson).toHaveBeenCalledTimes(2);
  });

  it("does not retry on other errors", async () => {
    generateJson.mockRejectedValue(new Error("network"));
    await expect(generateSummary([transit()])).rejects.toThrow("network");
    expect(generateJson).toHaveBeenCalledTimes(1);
  });
});

describe("summaryCacheKey", () => {
  const input = { birthDate: "1990-06-15", birthPlace: "Paris", birthTime: "14:30", lat: 48.85661, lon: 2.35222 };
  const noon = new Date("2030-03-10T12:00:00Z");

  it("ignores the place label and keys by input and UTC day", () => {
    expect(summaryCacheKey({ ...input, birthPlace: "paris, france" }, noon)).toBe(summaryCacheKey(input, noon));
    expect(summaryCacheKey(input, new Date("2030-03-10T23:59:59Z"))).toBe(summaryCacheKey(input, noon));
    expect(summaryCacheKey(input, new Date("2030-03-11T00:00:00Z"))).not.toBe(summaryCacheKey(input, noon));
  });

  it.each([
    ["birth date", { birthDate: "1990-06-16" }],
    ["birth time", { birthTime: undefined }],
    ["coordinates", { lat: 48.9 }],
  ])("changes with the %s", (_case, change) => {
    expect(summaryCacheKey({ ...input, ...change }, noon)).not.toBe(summaryCacheKey(input, noon));
  });
});

describe("msUntilEndOfDay", () => {
  it("counts down to the next UTC midnight", () => {
    expect(msUntilEndOfDay(new Date("2030-03-10T23:00:00Z"))).toBe(3_600_000);
    expect(msUntilEndOfDay(new Date("2030-03-10T00:00:00Z"))).toBe(86_400_000);
  });
});
