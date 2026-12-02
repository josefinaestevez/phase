import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Transit } from "@/types";

const { generateJson } = vi.hoisted(() => ({ generateJson: vi.fn() }));
vi.mock("@/lib/gemini", () => ({ generateJson }));

import { SYSTEM_PROMPT, buildSummaryPrompt, generateSummary } from "./summary";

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
