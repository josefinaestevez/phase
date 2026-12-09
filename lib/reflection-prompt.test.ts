import { describe, expect, it } from "vitest";
import { pickReflectionPrompt } from "./reflection-prompt";
import { ASPECT_TONE, fallbackPrompt, reflectionPrompts } from "./reflection-prompts";
import type { AspectType, Planet, Transit } from "@/types";

function transit(natalPlanet: Planet, type: AspectType): Transit {
  const position = { planet: natalPlanet, longitude: 0, sign: "Aries" as const, degreeInSign: 0 };
  return {
    id: `Saturn-${type}-${natalPlanet}`,
    transitPlanet: "Saturn",
    natalPlanet,
    aspect: { type, orb: 1 },
    intensity: "strong",
    label: "",
    description: "",
    transitPosition: position,
    natalPosition: position,
  };
}

describe("pickReflectionPrompt", () => {
  it("is chosen from the first (strongest) transit", () => {
    const text = pickReflectionPrompt([transit("Moon", "square"), transit("Sun", "trine")], "en");
    expect(text).toBe(reflectionPrompts.en.Moon.tense);
  });

  it("uses the tone of the aspect", () => {
    expect(pickReflectionPrompt([transit("Venus", "conjunction")], "es")).toBe(reflectionPrompts.es.Venus.merging);
    expect(pickReflectionPrompt([transit("Venus", "sextile")], "es")).toBe(reflectionPrompts.es.Venus.flowing);
    expect(pickReflectionPrompt([transit("Venus", "opposition")], "es")).toBe(reflectionPrompts.es.Venus.tense);
  });

  it("falls back to a general question without transits", () => {
    expect(pickReflectionPrompt([], "en")).toBe(fallbackPrompt.en);
    expect(pickReflectionPrompt([], "es")).toBe(fallbackPrompt.es);
  });

  it("has a question for every planet, tone and language, with no exclamation marks", () => {
    const tones = new Set(Object.values(ASPECT_TONE));
    for (const language of ["en", "es"] as const) {
      for (const planet of Object.keys(reflectionPrompts[language]) as Planet[]) {
        for (const tone of tones) {
          const text = reflectionPrompts[language][planet][tone];
          expect(text.endsWith("?") || text.endsWith("."), `${language} ${planet} ${tone}`).toBe(true);
          expect(text).not.toContain("!");
        }
      }
    }
  });

  it("avoids gendered or Latin American Spanish forms", () => {
    const all = Object.values(reflectionPrompts.es).flatMap((tones) => Object.values(tones));
    all.push(fallbackPrompt.es);
    for (const text of all)
      expect(text).not.toMatch(/\b(list[oa]|dispuest[oa]|agotad[oa]|conectad[oa]|ingresa|agrega)\b/);
  });
});
