import { describe, expect, it } from "vitest";
import {
  define,
  GLOSSARY,
  NEUTRAL_TERMS,
  whyItMatters,
  GLOSSARY_GROUPS,
  GLOSSARY_TERMS,
  PLANET_ROLES,
  glossaryAnchor,
  glossaryHref,
  normalizeSearch,
  searchGlossary,
  type HouseTerm,
} from "./glossary";
import { glossaryCopy } from "./glossary-copy";
import { houseTheme } from "./natal/interpretations";
import { names } from "./page-copy";
import { ASPECTS, NATAL_PLANETS, TRANSIT_PLANETS } from "./transits/ephemeris-provider";
import { ZODIAC_SIGNS } from "./zodiac";

const LANGUAGES = ["en", "es"] as const;

describe("glossary data", () => {
  it("defines every engine term and every sign", () => {
    const terms = [
      ...ASPECTS.map((aspect) => aspect.type),
      ...TRANSIT_PLANETS,
      ...NATAL_PLANETS,
      ...ZODIAC_SIGNS,
      "transit",
      "natal",
      "orb",
    ];
    for (const term of terms) expect(GLOSSARY_TERMS, term).toContain(term);
  });

  it.each(LANGUAGES)("gives every planet a role phrase in %s, with no “you”", (language) => {
    for (const planet of NATAL_PLANETS) {
      const role = PLANET_ROLES[planet][language];
      expect(role?.trim(), planet).toBeTruthy();
      expect(role, planet).not.toMatch(language === "en" ? /\byou(r)?\b/i : /(?<!\p{L})(tú|tu|te|ti)(?!\p{L})/iu);
    }
  });

  it("has a house entry for each of the twelve houses", () => {
    for (let n = 1; n <= 12; n++) expect(GLOSSARY_TERMS).toContain(`house-${n}`);
  });

  it.each(LANGUAGES)("gives every term a name, definition, why and where in %s", (language) => {
    for (const term of GLOSSARY_TERMS) {
      const text = GLOSSARY[term][language];
      for (const field of ["name", "definition", "why", "where"] as const) {
        expect(text[field]?.trim(), `${term}.${field}`).toBeTruthy();
      }
    }
  });

  it("puts every term in a known group, and every group has terms", () => {
    for (const term of GLOSSARY_TERMS) expect(GLOSSARY_GROUPS, term).toContain(GLOSSARY[term].group);
    for (const group of GLOSSARY_GROUPS) {
      expect(
        GLOSSARY_TERMS.some((term) => GLOSSARY[term].group === group),
        group
      ).toBe(true);
      for (const language of LANGUAGES) expect(glossaryCopy[language].groups[group]).toBeTruthy();
    }
  });

  it("lists each group's terms together, in page order", () => {
    const order = GLOSSARY_TERMS.map((term) => GLOSSARY_GROUPS.indexOf(GLOSSARY[term].group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("gives every term a unique anchor that doesn't clash with a group heading", () => {
    const anchors = GLOSSARY_TERMS.map(glossaryAnchor);
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const anchor of anchors) {
      expect(anchor).toMatch(/^[a-z0-9-]+$/);
      expect(GLOSSARY_GROUPS).not.toContain(anchor);
    }
  });

  it.each(LANGUAGES)("gives every term a unique name in %s", (language) => {
    const termNames = GLOSSARY_TERMS.map((term) => GLOSSARY[term][language].name.toLowerCase());
    expect(new Set(termNames).size).toBe(termNames.length);
  });

  it.each(LANGUAGES)("names planets, signs and aspects as the rest of the app does in %s", (language) => {
    for (const term of [...TRANSIT_PLANETS, ...ZODIAC_SIGNS, ...ASPECTS.map((aspect) => aspect.type)]) {
      expect(GLOSSARY[term][language].name.toLowerCase(), term).toBe(names[language](term).toLowerCase());
    }
  });

  it.each(LANGUAGES)("describes each house with the chart's area of life in %s", (language) => {
    for (let n = 1; n <= 12; n++) {
      expect(define(`house-${n}` as HouseTerm, language)).toContain(houseTheme(n, language));
    }
  });

  it("keeps each English definition to one short sentence", () => {
    for (const term of GLOSSARY_TERMS) {
      const definition = GLOSSARY[term].en.definition;
      expect(definition.length, term).toBeLessThanOrEqual(120);
      expect(definition.match(/[.!?](\s|$)/g), term).toHaveLength(1);
    }
  });

  it("uses Spanish quotation marks and no English quotes in Spanish copy", () => {
    for (const term of GLOSSARY_TERMS) {
      const { name, definition, why, where } = GLOSSARY[term].es;
      expect(`${name} ${definition} ${why} ${where}`, term).not.toMatch(/[“”"]/);
    }
  });
});

describe("define", () => {
  it("returns the definition in the requested language, English by default", () => {
    expect(define("orb")).toBe(GLOSSARY.orb.en.definition);
    expect(define("orb", "es")).toBe(GLOSSARY.orb.es.definition);
  });
});

describe("glossary links", () => {
  it("builds stable anchors and deep links", () => {
    expect(glossaryAnchor("orb")).toBe("orb");
    expect(glossaryAnchor("Sun")).toBe("sun");
    expect(glossaryAnchor("lunar nodes")).toBe("lunar-nodes");
    expect(glossaryAnchor("house-7")).toBe("house-7");
    expect(glossaryHref("true node")).toBe("/glossary#true-node");
  });
});

describe("searchGlossary", () => {
  it("returns every term for an empty or blank query", () => {
    expect(searchGlossary("", "en")).toEqual(GLOSSARY_TERMS);
    expect(searchGlossary("   ", "es")).toEqual(GLOSSARY_TERMS);
  });

  it("matches names regardless of case and accents", () => {
    expect(searchGlossary("ORB", "en")).toContain("orb");
    expect(searchGlossary("geminis", "es")).toContain("Gemini");
    expect(searchGlossary("Plutón", "es")).toContain("Pluto");
    expect(searchGlossary("pluton", "es")).toContain("Pluto");
  });

  it("matches the definition and why-it-matters text, in the reader's language", () => {
    expect(searchGlossary("rising sign", "en")).toContain("ascendant");
    expect(searchGlossary("placidus", "es")).toContain("house systems");
    expect(searchGlossary("rising sign", "es")).not.toContain("ascendant");
  });

  it("requires every word, in any order", () => {
    const results = searchGlossary("water cardinal", "en");
    expect(results).toContain("Cancer");
    expect(results).not.toContain("Scorpio");
    expect(results).not.toContain("Aries");
  });

  it("keeps page order and returns nothing when no term matches", () => {
    const results = searchGlossary("node", "en");
    expect(results).toEqual(GLOSSARY_TERMS.filter((term) => results.includes(term)));
    expect(searchGlossary("xyzzy", "en")).toEqual([]);
  });
});

describe("normalizeSearch", () => {
  it("lowercases, trims and removes accents", () => {
    expect(normalizeSearch("  Medio Cielo Ñandú ")).toBe("medio cielo nandu");
  });
});

describe("neutral wording", () => {
  it.each(LANGUAGES)("gives neutral texts that don't address the reader in %s", (language) => {
    const second =
      language === "en"
        ? /\byours?\b|\byou\b/i
        : /(?<!\p{L})(tu|tus|te|ti|naciste|valoras|creces|trabajas|actúas|quieres|decides|vinculas|das)(?!\p{L})/iu;
    for (const term of NEUTRAL_TERMS) {
      const text = GLOSSARY[term][language];
      const neutral = [define(term, language, false), whyItMatters(term, language, false)].filter(
        (value) => value !== text.definition && value !== text.why
      );
      for (const value of neutral) expect(value, term).not.toMatch(second);
    }
  });

  it("keeps the reader's wording by default, as on the glossary page", () => {
    expect(define("Venus", "en")).toBe(GLOSSARY.Venus.en.definition);
    expect(define("Venus", "en", false)).toContain("what someone values");
    expect(whyItMatters("Mars", "es", false)).toContain("una persona");
    // Terms without a neutral form fall back to their usual text.
    expect(define("Jupiter", "es", false)).toBe(GLOSSARY.Jupiter.es.definition);
    expect(define("house-2", "en", false)).toBe("Area of life: money, belongings and personal values.");
  });
});
