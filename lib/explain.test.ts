import { describe, expect, it } from "vitest";
import {
  explain,
  isGlossaryTerm,
  parseRichText,
  plainText,
  type ExplainSection,
  type ExplainSectionKind,
  type RichText,
} from "./explain";
import { explainCopy } from "./explain-copy";
import { define, GLOSSARY, GLOSSARY_TERMS, glossaryAnchor } from "./glossary";
import { HOUSE_SYSTEM_IDS } from "./natal/view";
import { ASPECTS } from "./transits/ephemeris-provider";
import type { AspectType } from "@/types";

const LANGUAGES = ["en", "es"] as const;
const WORDINGS = [true, false] as const;

/** At least one of each kind, with the variants that change the text. */
const SECTIONS: ExplainSection[] = [
  ...ASPECTS.map(({ type }): ExplainSection => ({
    kind: "transit",
    transitPlanet: "Mars",
    natalPlanet: "Moon",
    aspect: type,
    orb: 1.5,
    intensity: "strong",
    approximate: true,
  })),
  {
    kind: "transit",
    transitPlanet: "Sun",
    natalPlanet: "Venus",
    aspect: "trine",
    orb: 4.2,
    intensity: "moderate",
    approximate: false,
  },
  { kind: "natalPositions", hasTransits: true, approximate: false },
  { kind: "natalPositions", hasTransits: false, approximate: false },
  { kind: "natalPositions", hasTransits: true, approximate: true },
  { kind: "wheel", hasHouses: true, approximate: false },
  { kind: "wheel", hasHouses: false, approximate: true },
  { kind: "planet", planet: "Mars", sign: "Aries", house: 7, retrograde: true, approximate: false },
  { kind: "planet", planet: "Moon", sign: "Cancer", retrograde: false, approximate: true },
  { kind: "nodes", north: { sign: "Libra", house: 7 }, south: { sign: "Aries", house: 1 }, nodeType: "true" },
  { kind: "nodes", north: { sign: "Libra" }, south: { sign: "Aries" }, nodeType: "mean" },
  { kind: "angles", ascendant: "Libra", midheaven: "Cancer" },
  ...HOUSE_SYSTEM_IDS.map((system): ExplainSection => ({ kind: "houses", system })),
  { kind: "aspects", count: 12, approximate: true },
  { kind: "aspects", count: 0, approximate: false },
];

const KINDS: ExplainSectionKind[] = [
  "transit",
  "natalPositions",
  "wheel",
  "planet",
  "nodes",
  "angles",
  "houses",
  "aspects",
];

function parts(section: ExplainSection, language: "en" | "es", forSelf: boolean): RichText[] {
  const { what, how, points, why, approximate } = explain(section, { language, forSelf });
  return [what, how, ...points, why, ...(approximate ? [approximate] : [])];
}

/** Words that address the reader as tú. */
const SPANISH_SECOND_PERSON =
  /(?<!\p{L})(tu|tus|te|ti|naciste|valoras|creces|trabajas|actúas|quieres|decides|vinculas|das)(?!\p{L})/iu;

const anchors = new Set(GLOSSARY_TERMS.map(glossaryAnchor));

describe("explain", () => {
  it("covers every section kind", () => {
    expect(new Set(SECTIONS.map((section) => section.kind))).toEqual(new Set(KINDS));
  });

  describe.each(LANGUAGES)("in %s", (language) => {
    it.each(WORDINGS)("gives every section a non-empty what, how and why (for self: %s)", (forSelf) => {
      for (const section of SECTIONS) {
        const { what, how, why } = explain(section, { language, forSelf });
        for (const text of [what, how, why]) expect(plainText(text).trim().length, section.kind).toBeGreaterThan(20);
        for (const text of parts(section, language, forSelf)) {
          for (const segment of text) {
            const shown = typeof segment === "string" ? segment : segment.text;
            expect(shown, section.kind).not.toBe("");
          }
          const plain = plainText(text);
          // No markup, placeholder or missing value left over.
          expect(plain, section.kind).not.toMatch(/\[|\]\(|undefined|null|NaN|\$\{/);
          expect(plain, section.kind).not.toMatch(/\s{2,}|\s[.,;:]/);
        }
      }
    });

    it.each(WORDINGS)("links only to terms with an anchor on /glossary (for self: %s)", (forSelf) => {
      for (const section of SECTIONS) {
        const links = parts(section, language, forSelf)
          .flat()
          .filter((segment) => typeof segment !== "string");
        expect(links.length, section.kind).toBeGreaterThan(0);
        for (const { term } of links) {
          expect(GLOSSARY_TERMS, `${section.kind} → ${term}`).toContain(term);
          expect(anchors.has(glossaryAnchor(term))).toBe(true);
        }
      }
    });

    it("adds the approximate note only to sections that depend on a missing birth time", () => {
      for (const section of SECTIONS) {
        const { approximate } = explain(section, { language, forSelf: true });
        expect(Boolean(approximate), section.kind).toBe("approximate" in section && section.approximate);
      }
      const note = explain(
        { kind: "natalPositions", hasTransits: true, approximate: true },
        { language, forSelf: true }
      ).approximate!;
      expect(plainText(note)).toContain("≈");
      expect(note).toContainEqual(expect.objectContaining({ term: "birth time accuracy" }));
      // The facts come from the glossary.
      expect(plainText(note)).toContain(GLOSSARY.Moon[language].why);
      expect(plainText(note)).toContain(GLOSSARY["birth time accuracy"][language].where);
    });

    it("mentions the transit cards only when there are some", () => {
      const what = (hasTransits: boolean) =>
        plainText(
          explain({ kind: "natalPositions", hasTransits, approximate: false }, { language, forSelf: true }).what
        );
      const cards = language === "es" ? "tarjeta de tránsito" : "transit card";
      expect(what(true)).toContain(cards);
      expect(what(false)).not.toContain(cards);
    });

    it("names houses with their number in Spanish and ordinal in English", () => {
      const { what } = explain(
        { kind: "planet", planet: "Sun", sign: "Leo", house: 7, retrograde: false, approximate: false },
        { language, forSelf: true }
      );
      expect(plainText(what)).toContain(language === "es" ? "en tu casa 7." : "in your 7th house.");
    });

    it("builds a planet's layers from the glossary's definitions", () => {
      const section: ExplainSection = {
        kind: "planet",
        planet: "Mars",
        sign: "Aries",
        house: 7,
        retrograde: true,
        approximate: false,
      };
      const { points, why } = explain(section, { language, forSelf: true });
      const text = points.map(plainText);
      expect(text).toHaveLength(4);
      expect(text[0]).toContain(define("Mars", language));
      expect(text[1]).toContain(define("Aries", language));
      expect(text[2]).toContain(define("house-7", language));
      expect(text[3]).toContain(define("retrograde", language));
      expect(plainText(why)).toContain(GLOSSARY.Mars[language].why);
      expect(points.flat()).toContainEqual(expect.objectContaining({ term: "house-7" }));
    });

    it("leaves the house out when the houses aren't known", () => {
      const { what, points } = explain(
        { kind: "planet", planet: "Moon", sign: "Cancer", retrograde: false, approximate: true },
        { language, forSelf: true }
      );
      expect(points).toHaveLength(2);
      expect(what.some((segment) => typeof segment !== "string" && segment.term.startsWith("house-"))).toBe(false);
    });

    it("describes a transit from its planets, aspect and orb", () => {
      const { what, how, points } = explain(SECTIONS[0], { language, forSelf: true });
      expect(what).toContainEqual(expect.objectContaining({ term: "Mars" }));
      expect(what).toContainEqual(expect.objectContaining({ term: "Moon" }));
      expect(what).toContainEqual(expect.objectContaining({ term: "conjunction" }));
      expect(plainText(how)).toContain(language === "es" ? "1,5°" : "1.5°");
      expect(points.map(plainText)[2]).toContain(define("conjunction", language));
    });
  });

  it("words someone else's details without “you”", () => {
    for (const section of SECTIONS) {
      // What a section shows is about the person; "how" may still address the reader ("you'll find…").
      expect(plainText(explain(section, { language: "en", forSelf: false }).what), section.kind).not.toMatch(
        /\byou(r)?\b/i
      );
      expect(plainText(explain(section, { language: "es", forSelf: false }).what), section.kind).not.toMatch(
        /\b(tu|tus|naciste)\b/i
      );
    }
    // Glossary text included for someone else's details is the neutral wording, not "your"/tú.
    for (const section of SECTIONS) {
      const en = explain(section, { language: "en", forSelf: false });
      expect(parts(section, "en", false).map(plainText).join(" "), section.kind).not.toMatch(/\byours?\b/i);
      for (const text of [en.what, ...en.points, en.why]) expect(plainText(text), section.kind).not.toMatch(/\byou\b/i);
      expect(parts(section, "es", false).map(plainText).join(" "), section.kind).not.toMatch(SPANISH_SECOND_PERSON);
    }
    expect(plainText(explain(SECTIONS[0], { language: "en", forSelf: true }).what)).toContain("when you were born");
    expect(plainText(explain(SECTIONS[0], { language: "es", forSelf: true }).what)).toContain("cuando naciste");
  });

  it("uses the right article for each planet and aspect", () => {
    const what = (section: ExplainSection, language: "en" | "es") =>
      plainText(explain(section, { language, forSelf: true }).what);
    const transit = (aspect: AspectType): ExplainSection => ({
      kind: "transit",
      transitPlanet: "Sun",
      natalPlanet: "Moon",
      aspect,
      orb: 1,
      intensity: "strong",
      approximate: false,
    });
    expect(what(transit("opposition"), "en")).toContain(
      "the Sun in today’s sky forms an opposition with the spot where the Moon was"
    );
    expect(what(transit("square"), "en")).toContain("forms a square");
    expect(what(transit("square"), "es")).toContain(
      "el Sol en el cielo de hoy forma una cuadratura con el punto donde estaba la Luna"
    );
    expect(what(transit("trine"), "es")).toContain("forma un trígono");
    expect(what(transit("sextile"), "es")).toContain("forma un sextil");
    expect(what(transit("conjunction"), "es")).toContain("forma una conjunción");
  });

  it("names the house system shown", () => {
    expect(
      plainText(explain({ kind: "houses", system: "whole-sign" }, { language: "en", forSelf: true }).how)
    ).toContain("Whole Sign houses");
    expect(plainText(explain({ kind: "houses", system: "equal" }, { language: "es", forSelf: true }).how)).toContain(
      "Casas iguales"
    );
  });

  it("has the same labels in English and Spanish", () => {
    expect(Object.keys(explainCopy.es).sort()).toEqual(Object.keys(explainCopy.en).sort());
    expect(explainCopy.es.toggle).toBe("Qué significa esto");
  });
});

describe("parseRichText", () => {
  it("splits glossary links from plain text", () => {
    expect(parseRichText("A [square](square) and an [orb](orb).")).toEqual([
      "A ",
      { text: "square", term: "square" },
      " and an ",
      { text: "orb", term: "orb" },
      ".",
    ]);
    expect(parseRichText("[Mars](Mars)")).toEqual([{ text: "Mars", term: "Mars" }]);
    expect(parseRichText("No links")).toEqual(["No links"]);
  });

  it("keeps an unknown term as plain text", () => {
    expect(parseRichText("See [this](nowhere).")).toEqual(["See ", "this", "."]);
    expect(isGlossaryTerm("nowhere")).toBe(false);
    expect(isGlossaryTerm("toString")).toBe(false);
    expect(isGlossaryTerm("lunar nodes")).toBe(true);
  });
});
