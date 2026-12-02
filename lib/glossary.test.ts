import { describe, expect, it } from "vitest";
import { GLOSSARY } from "./glossary";
import { ASPECTS, NATAL_PLANETS, TRANSIT_PLANETS } from "./transits/ephemeris-provider";

describe("glossary", () => {
  const terms = [
    ...ASPECTS.map((aspect) => aspect.type),
    ...TRANSIT_PLANETS,
    ...NATAL_PLANETS,
    "transit",
    "natal",
    "orb",
  ];

  it.each(Object.entries(GLOSSARY))("defines every engine term in %s", (_language, glossary) => {
    for (const term of terms) {
      expect(glossary[term as keyof typeof glossary]?.trim(), term).toBeTruthy();
    }
  });

  it("keeps each definition to one short sentence", () => {
    for (const definition of Object.values(GLOSSARY.en)) {
      expect(definition.length).toBeLessThanOrEqual(120);
      expect(definition.match(/[.!?](\s|$)/g)).toHaveLength(1);
    }
  });
});
