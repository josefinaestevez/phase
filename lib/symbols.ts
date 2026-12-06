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
  sextile: "text-emerald-400",
  square: "text-rose-400",
  trine: "text-sky-400",
  opposition: "text-violet-400",
};

/** Same hues as ASPECT_COLORS, for SVG strokes. */
export const ASPECT_STROKES: Record<AspectType, string> = {
  conjunction: "stroke-arcana-accent",
  sextile: "stroke-emerald-400",
  square: "stroke-rose-400",
  trine: "stroke-sky-400",
  opposition: "stroke-violet-400",
};

export const NODE_SYMBOLS: Record<LunarNode, string> = {
  "North Node": `☊${TEXT}`,
  "South Node": `☋${TEXT}`,
};
