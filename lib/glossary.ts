import type { AspectType, Planet } from "@/types";
import type { Language } from "@/lib/translations";

export type GlossaryTerm =
  | AspectType
  | Planet
  | "transit"
  | "natal"
  | "orb"
  | "ascendant"
  | "midheaven"
  | "house"
  | "retrograde"
  | "lunar nodes"
  | "true node"
  | "mean node";

export const GLOSSARY: Record<Language, Record<GlossaryTerm, string>> = {
  en: {
    transit:
      "A planet in today's sky forming an angle to a planet in your birth chart.",
    natal:
      "Refers to your birth chart: where the planets were at the moment you were born.",
    orb:
      "How far, in degrees, the angle is from exact; the smaller it is, the stronger the influence.",
    ascendant:
      "The sign rising on the eastern horizon at your birth, linked to how you meet the world.",
    midheaven:
      "The highest point of the sky at your birth, linked to your public life and direction.",
    house:
      "One of twelve slices of the sky at your birth, each tied to an area of everyday life.",
    retrograde:
      "Seen from Earth, the planet seemed to move backwards, often read as its themes turning inward.",
    "lunar nodes":
      "Where the Moon's path crosses the Sun's, often read as the North Node's growth and the South Node's habits.",
    "true node":
      "The node's exact position at your birth, which wobbles a little; Phase uses it by default.",
    "mean node":
      "An averaged, steadily moving node that smooths out the wobble; some astrologers prefer it.",
    conjunction:
      "The two planets line up in the same spot, so their themes blend and feel amplified.",
    sextile:
      "The planets are 60° apart, an easy angle that offers small openings if you act on them.",
    square:
      "The planets are 90° apart, a tense angle that can feel like friction and prompts change.",
    trine:
      "The planets are 120° apart, a harmonious angle where things tend to flow with little effort.",
    opposition:
      "The planets sit on opposite sides of the sky, asking you to balance two pulls.",
    Sun: "Associated with your sense of self, purpose and vitality.",
    Moon: "Associated with emotions, moods and what makes you feel safe.",
    Mercury: "Associated with thinking, communication and everyday decisions.",
    Venus: "Associated with relationships, pleasure, beauty and what you value.",
    Mars: "Associated with energy, drive, assertiveness and taking action.",
    Jupiter: "Associated with growth, optimism, learning and opportunity.",
    Saturn: "Associated with responsibility, limits, effort and long-term structure.",
    Uranus: "Associated with change, surprises and the urge for freedom.",
    Neptune: "Associated with imagination, intuition, ideals and blurred lines.",
    Pluto: "Associated with deep, slow transformation and personal power.",
  },
};

export function define(term: GlossaryTerm, language: Language = "en"): string {
  return GLOSSARY[language][term];
}
