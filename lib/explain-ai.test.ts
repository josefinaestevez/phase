import { describe, expect, it } from "vitest";
import {
  buildExplanationPrompt,
  explanationCacheKey,
  explanationCacheTtlMs,
  resolveExplanation,
  staticExplanationText,
  type ExplainSource,
} from "@/lib/explain-ai";
import { wordingInstruction } from "@/lib/language";
import { computeNatalChart } from "@/lib/natal/chart";
import { NATAL_SUMMARY_CACHE_TTL_MS } from "@/lib/natal/summary";
import { chartView, DEFAULT_SETTINGS } from "@/lib/natal/view";
import { toBirthData } from "@/lib/geo/timezone";
import { getTransits } from "@/lib/transits/ephemeris-provider";

const birth = toBirthData({
  birthDate: "1990-06-15",
  birthPlace: "Paris",
  birthTime: "14:30",
  lat: 48.8566,
  lon: 2.3522,
});
const day = new Date("2026-12-04T21:15:00Z");
const chart: ExplainSource = { kind: "chart", chart: chartView(computeNatalChart(birth), DEFAULT_SETTINGS) };

async function transitsSource(): Promise<Extract<ExplainSource, { kind: "transits" }>> {
  return { kind: "transits", result: await getTransits(birth, day), birthTimeKnown: true };
}

describe("resolving a section", () => {
  it("finds today's transit and its facts, and nothing for one not in the reading", async () => {
    const source = await transitsSource();
    const [transit] = source.result.transits;
    const resolved = resolveExplanation({ kind: "transit", id: transit.id }, source)!;
    expect(resolved.section).toMatchObject({
      kind: "transit",
      transitPlanet: transit.transitPlanet,
      natalPlanet: transit.natalPlanet,
    });
    expect(resolved.facts).toContain(`natal ${transit.natalPlanet} is in ${transit.natalPosition.sign}`);
    expect(resolveExplanation({ kind: "transit", id: "Earth-trine-Sun" }, source)).toBeUndefined();
    // Chart sections aren't part of today's reading.
    expect(resolveExplanation({ kind: "wheel" }, source)).toBeUndefined();
  });

  it("lists the natal positions and notes a missing birth time", async () => {
    const source = { ...(await transitsSource()), birthTimeKnown: false };
    const { section, facts } = resolveExplanation({ kind: "natalPositions" }, source)!;
    expect(section).toMatchObject({ kind: "natalPositions", approximate: true });
    expect(facts).toContain("- Natal Sun in Gemini");
    expect(facts).toContain("Birth time unknown");
  });

  it("builds chart sections from the chart only", () => {
    const sun = resolveExplanation({ kind: "planet", planet: "Sun" }, chart)!;
    expect(sun.section).toMatchObject({ kind: "planet", planet: "Sun", sign: "Gemini" });
    expect(sun.facts).toMatch(/^- Sun in Gemini, house \d+/);
    expect(resolveExplanation({ kind: "houses" }, chart)!.facts).toContain("House system: placidus.");
    expect(resolveExplanation({ kind: "angles" }, chart)!.facts).toMatch(/- Ascendant in \w+\n- Midheaven in \w+/);
    expect(resolveExplanation({ kind: "natalPositions" }, chart)).toBeUndefined();
  });

  it("has no angles or houses without a birth time", () => {
    const noTime: ExplainSource = {
      kind: "chart",
      chart: chartView(computeNatalChart({ ...birth, birthTime: undefined }), DEFAULT_SETTINGS),
    };
    expect(resolveExplanation({ kind: "angles" }, noTime)).toBeUndefined();
    expect(resolveExplanation({ kind: "houses" }, noTime)).toBeUndefined();
    expect(resolveExplanation({ kind: "wheel" }, noTime)!.section).toMatchObject({
      kind: "wheel",
      hasHouses: false,
      approximate: true,
    });
  });
});

describe("the prompt", () => {
  it("holds the facts and the static explanation, in the reader's language and wording", () => {
    const resolved = resolveExplanation({ kind: "planet", planet: "Sun" }, chart)!;
    const english = buildExplanationPrompt(resolved, "en", true);
    expect(english).toContain(resolved.facts);
    expect(english).toContain(staticExplanationText(resolved.section, "en", true));
    // The glossary's definition of the Sun, as the static text quotes it.
    expect(staticExplanationText(resolved.section, "en", true)).toMatch(/Sun/);
    expect(buildExplanationPrompt(resolved, "es", false)).toContain(
      staticExplanationText(resolved.section, "es", false)
    );
    expect(wordingInstruction(true)).toContain('"you"');
    expect(wordingInstruction(false)).toContain('"this person"');
  });
});

describe("explanation cache keys", () => {
  const options = { language: "en" as const, forSelf: true, now: day };

  it("differ by language, wording, section and birth details", () => {
    const target = { kind: "planet", planet: "Sun" } as const;
    const resolved = resolveExplanation(target, chart)!;
    const key = explanationCacheKey(birth, target, resolved, chart, options);
    expect(explanationCacheKey(birth, target, resolved, chart, options)).toBe(key);
    expect(explanationCacheKey(birth, target, resolved, chart, { ...options, language: "es" })).not.toBe(key);
    expect(explanationCacheKey(birth, target, resolved, chart, { ...options, forSelf: false })).not.toBe(key);
    expect(explanationCacheKey({ ...birth, birthTime: "14:31" }, target, resolved, chart, options)).not.toBe(key);
    const moon = { kind: "planet", planet: "Moon" } as const;
    expect(explanationCacheKey(birth, moon, resolveExplanation(moon, chart)!, chart, options)).not.toBe(key);
    // The place name is only a label.
    expect(explanationCacheKey({ ...birth, birthPlace: "Elsewhere" }, target, resolved, chart, options)).toBe(key);
  });

  it("key chart sections on the settings used, and today's on the UTC day but not the orb", async () => {
    const target = { kind: "aspects" } as const;
    const wholeSign: ExplainSource = {
      kind: "chart",
      chart: chartView(computeNatalChart(birth), { houseSystem: "whole-sign", nodeType: "true" }),
    };
    expect(explanationCacheKey(birth, target, resolveExplanation(target, wholeSign)!, wholeSign, options)).not.toBe(
      explanationCacheKey(birth, target, resolveExplanation(target, chart)!, chart, options)
    );

    const source = await transitsSource();
    const transit = { kind: "transit", id: source.result.transits[0].id } as const;
    const resolved = resolveExplanation(transit, source)!;
    const key = explanationCacheKey(birth, transit, resolved, source, options);
    const moved = { ...resolved, section: { ...resolved.section, orb: 9.9 } as typeof resolved.section };
    expect(explanationCacheKey(birth, transit, moved, source, options)).toBe(key);
    const nextDay = new Date("2026-12-05T01:00:00Z");
    expect(explanationCacheKey(birth, transit, resolved, source, { ...options, now: nextDay })).not.toBe(key);
  });

  it("keep today's paragraphs until the end of the UTC day at most, the chart's for a day", async () => {
    expect(explanationCacheTtlMs(await transitsSource(), day)).toBe(2 * 3_600_000 + 45 * 60_000);
    expect(explanationCacheTtlMs(chart, day)).toBe(NATAL_SUMMARY_CACHE_TTL_MS);
  });
});
