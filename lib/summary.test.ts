import { beforeEach, describe, expect, it, vi } from "vitest";
import { summaryResponseSchema } from "@/lib/schemas";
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
  SUMMARY_CACHE_MAX_TTL_MS,
  msUntilEndOfDay,
  summaryCacheKey,
  summaryCacheTtlMs,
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
      expect.objectContaining({ systemInstruction: expect.stringContaining(SYSTEM_PROMPT) })
    );
  });

  it("passes the summary schema and deadline to generateJson", async () => {
    generateJson.mockResolvedValueOnce(summary);
    const deadline = Date.now() + 18_000;
    await generateSummary([transit()], deadline);
    expect(generateJson).toHaveBeenCalledWith(expect.objectContaining({ schema: summaryResponseSchema, deadline }));
  });

  it("adds no retry of its own on top of generateJson", async () => {
    generateJson.mockRejectedValue(new SyntaxError("bad json"));
    await expect(generateSummary([transit()])).rejects.toThrow(SyntaxError);
    expect(generateJson).toHaveBeenCalledTimes(1);
  });
});

describe("summaryCacheKey", () => {
  const input = { birthDate: "1990-06-15", birthPlace: "Paris", birthTime: "14:30", lat: 48.85661, lon: 2.35222 };
  const noon = new Date("2030-03-10T12:00:00Z");
  const transits = [transit(), transit({ id: "Sun-trine-Moon", intensity: "mild" })];
  const key = (over: Partial<typeof input> = {}, set = transits, now = noon) =>
    summaryCacheKey({ ...input, ...over }, set, now);

  it("ignores the place label and keys by input and UTC day", () => {
    expect(key({ birthPlace: "paris, france" })).toBe(key());
    expect(key({}, transits, new Date("2030-03-10T23:59:59Z"))).toBe(key());
    expect(key({}, transits, new Date("2030-03-11T00:00:00Z"))).not.toBe(key());
  });

  it.each([
    ["birth date", { birthDate: "1990-06-16" }],
    ["birth time", { birthTime: undefined }],
    ["coordinates", { lat: 48.9 }],
  ])("changes with the %s", (_case, change) => {
    expect(key(change)).not.toBe(key());
  });

  it("ignores the order of the transits", () => {
    expect(key({}, [...transits].reverse())).toBe(key());
  });

  it.each([
    ["a transit is added", [...transits, transit({ id: "Mars-square-Venus" })]],
    ["a transit drops out", transits.slice(0, 1)],
    ["the aspect changes", [transit({ id: "Mercury-trine-Saturn" }), transits[1]]],
    ["the intensity changes", [transit({ intensity: "moderate" }), transits[1]]],
  ])("changes when %s", (_case, set) => {
    expect(key({}, set)).not.toBe(key());
  });
});

describe("summaryCacheTtlMs", () => {
  it("caps the lifetime at 3 hours and never crosses UTC midnight", () => {
    expect(SUMMARY_CACHE_MAX_TTL_MS).toBe(3 * 3_600_000);
    expect(summaryCacheTtlMs(new Date("2030-03-10T08:00:00Z"))).toBe(SUMMARY_CACHE_MAX_TTL_MS);
    expect(summaryCacheTtlMs(new Date("2030-03-10T23:00:00Z"))).toBe(3_600_000);
  });
});

describe("msUntilEndOfDay", () => {
  it("counts down to the next UTC midnight", () => {
    expect(msUntilEndOfDay(new Date("2030-03-10T23:00:00Z"))).toBe(3_600_000);
    expect(msUntilEndOfDay(new Date("2030-03-10T00:00:00Z"))).toBe(86_400_000);
  });
});

describe("wording for whose details these are", () => {
  it("addresses the reader by default and never for someone else", () => {
    expect(buildSummaryPrompt([transit()])).toContain("for the reader");
    expect(buildSummaryPrompt([transit()], false)).toContain("for this person");
  });

  it("keeps separate cache entries", () => {
    const request = { birthDate: "1990-06-15", birthPlace: "Madrid", lat: 40.4168, lon: -3.7038 };
    const key = (forSelf: boolean) => summaryCacheKey(request, [transit()], new Date(0), "en", forSelf);
    expect(key(true)).not.toBe(key(false));
  });
});
