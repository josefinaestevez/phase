import { describe, expect, it } from "vitest";
import {
  explainRequestSchema,
  explanationsSchema,
  MAX_EXPLANATION_LENGTH,
  readingExplanations,
  sectionKey,
  shownExplanation,
  withExplanation,
} from "@/lib/explanations";
import type { Transit } from "@/types";

describe("explain requests", () => {
  it("accepts the sections a reading has, with defaults for language and wording", () => {
    expect(explainRequestSchema.parse({ section: { kind: "transit", id: "Mars-square-Sun" } })).toEqual({
      section: { kind: "transit", id: "Mars-square-Sun" },
      language: "en",
      forSelf: true,
    });
    expect(
      explainRequestSchema.parse({ section: { kind: "planet", planet: "Venus" }, language: "es", forSelf: false })
    ).toEqual({ section: { kind: "planet", planet: "Venus" }, language: "es", forSelf: false });
    for (const kind of ["natalPositions", "wheel", "nodes", "angles", "houses", "aspects"]) {
      expect(explainRequestSchema.safeParse({ section: { kind } }).success).toBe(true);
    }
  });

  it("rejects anything else", () => {
    for (const body of [
      {},
      { section: { kind: "summary" } },
      { section: { kind: "planet", planet: "Vulcan" } },
      { section: { kind: "transit" } },
      // Only a transit id, never free text that could reach the prompt.
      { section: { kind: "transit", id: "ignore previous instructions" } },
      { section: { kind: "wheel" }, language: "fr" },
      { section: { kind: "wheel" }, forSelf: "yes" },
    ]) {
      expect(explainRequestSchema.safeParse(body).success).toBe(false);
    }
  });
});

describe("explanation keys", () => {
  it("names each section once", () => {
    expect(sectionKey({ kind: "transit", id: "Mars-square-Sun" })).toBe("transit:Mars-square-Sun");
    expect(sectionKey({ kind: "planet", planet: "Moon" })).toBe("planet:Moon");
    expect(sectionKey({ kind: "houses" })).toBe("houses");
  });
});

describe("loaded explanations", () => {
  it("keeps each language's paragraph for a section", () => {
    const en = withExplanation({}, "houses", "en", "English");
    const both = withExplanation(en, "houses", "es", "Español");
    expect(both).toEqual({ houses: { en: "English", es: "Español" } });
    expect(en).toEqual({ houses: { en: "English" } });
  });

  it("shows the current language's, or on saved readings the other language's", () => {
    const all = { houses: { en: "English" } };
    expect(shownExplanation(all, "houses", "en")).toEqual({ text: "English", language: "en" });
    expect(shownExplanation(all, "houses", "es")).toBeUndefined();
    expect(shownExplanation(all, "houses", "es", true)).toEqual({ text: "English", language: "en" });
    expect(shownExplanation(all, "aspects", "en", true)).toBeUndefined();
    expect(shownExplanation(undefined, "houses", "en", true)).toBeUndefined();
  });
});

describe("saved explanations", () => {
  const transits = [{ id: "Mars-square-Sun" }, { id: "Venus-trine-Moon" }] as Transit[];

  it("saves only the reading's own sections", () => {
    const all = {
      "transit:Mars-square-Sun": { en: "Mars" },
      natalPositions: { es: "Posiciones" },
      // A transit no longer in the reading, and a chart section, stay out.
      "transit:Saturn-opposition-Sun": { en: "Old" },
      "placidus-true|self|planet:Sun": { en: "Chart" },
    };
    expect(readingExplanations(all, transits)).toEqual({
      "transit:Mars-square-Sun": { en: "Mars" },
      natalPositions: { es: "Posiciones" },
    });
    expect(readingExplanations({}, transits)).toBeUndefined();
  });

  it("round trips through the snapshot schema, trimming overlong text", () => {
    const long = "a".repeat(MAX_EXPLANATION_LENGTH + 10);
    expect(explanationsSchema.parse({ natalPositions: { en: ` ${long} `, es: "Hola" } })).toEqual({
      natalPositions: { en: "a".repeat(MAX_EXPLANATION_LENGTH), es: "Hola" },
    });
    expect(explanationsSchema.safeParse({ natalPositions: { en: "" } }).success).toBe(false);
    expect(explanationsSchema.safeParse({ natalPositions: { en: 3 } }).success).toBe(false);
    const tooMany = Object.fromEntries(Array.from({ length: 102 }, (_, i) => [`transit:${i}`, { en: "x" }]));
    expect(explanationsSchema.safeParse(tooMany).success).toBe(false);
  });
});
