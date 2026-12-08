import type { AspectType, LunarNode, Planet, ZodiacSign } from "@/types";

// U+FE0E asks for the text (not emoji) form, so the glyphs take the text colour.
const TEXT = "︎";

export const PLANET_SYMBOLS: Record<Planet, string> = {
  Sun: "☉",
  Moon: "☽",
  Mercury: "☿",
  Venus: "♀",
  Mars: "♂",
  Jupiter: "♃",
  Saturn: "♄",
  Uranus: "♅",
  Neptune: "♆",
  Pluto: "♇",
};

export const SIGN_SYMBOLS: Record<ZodiacSign, string> = {
  Aries: `♈${TEXT}`,
  Taurus: `♉${TEXT}`,
  Gemini: `♊${TEXT}`,
  Cancer: `♋${TEXT}`,
  Leo: `♌${TEXT}`,
  Virgo: `♍${TEXT}`,
  Libra: `♎${TEXT}`,
  Scorpio: `♏${TEXT}`,
  Sagittarius: `♐${TEXT}`,
  Capricorn: `♑${TEXT}`,
  Aquarius: `♒${TEXT}`,
  Pisces: `♓${TEXT}`,
};

export const ASPECT_SYMBOLS: Record<AspectType, string> = {
  conjunction: "☌",
  sextile: "✶",
  square: "□",
  trine: "△",
  opposition: "☍",
};

export const ASPECT_COLORS: Record<AspectType, string> = {
  conjunction: "text-arcana-accent",
  sextile: "text-aspect-sextile",
  square: "text-aspect-square",
  trine: "text-aspect-trine",
  opposition: "text-aspect-opposition",
};

/** Same hues as ASPECT_COLORS, for SVG strokes. */
export const ASPECT_STROKES: Record<AspectType, string> = {
  conjunction: "stroke-arcana-accent",
  sextile: "stroke-aspect-sextile",
  square: "stroke-aspect-square",
  trine: "stroke-aspect-trine",
  opposition: "stroke-aspect-opposition",
};

export const NODE_SYMBOLS: Record<LunarNode, string> = {
  "North Node": `☊${TEXT}`,
  "South Node": `☋${TEXT}`,
};
