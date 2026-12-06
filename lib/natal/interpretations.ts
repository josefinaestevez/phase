import type { Language } from "@/lib/language";

/** Plain-language area of life for each house, 1st to 12th. */
export const HOUSE_THEMES: readonly string[] = [
  "self, body and how you come across",
  "money, belongings and what you value",
  "communication, learning and siblings",
  "home, family and roots",
  "creativity, play and romance",
  "daily work, routines and health",
  "partnerships and close one-to-one bonds",
  "intimacy, shared resources and change",
  "travel, beliefs and higher learning",
  "career, reputation and direction",
  "friends, groups and hopes",
  "rest, solitude and the hidden",
];

const SPANISH_HOUSE_THEMES = [
  "identidad, cuerpo y cómo te muestras",
  "dinero, pertenencias y lo que valoras",
  "comunicación, aprendizaje y hermanos",
  "hogar, familia y raíces",
  "creatividad, juego y romance",
  "trabajo cotidiano, rutinas y salud",
  "pareja y vínculos personales cercanos",
  "intimidad, recursos compartidos y cambio",
  "viajes, creencias y estudios superiores",
  "carrera, reputación y rumbo",
  "amistades, grupos y esperanzas",
  "descanso, soledad y lo que permanece oculto",
];

/** The themes above that address the reader, worded for someone else's details. */
const NEUTRAL_HOUSE_THEMES: Record<Language, Partial<Record<number, string>>> = {
  en: { 1: "self, body and first impressions", 2: "money, belongings and personal values" },
  es: { 1: "identidad, cuerpo y primera impresión", 2: "dinero, pertenencias y valores personales" },
};

/** `forSelf` false words it for someone else's details (no "you"/tú), as in lib/readings/wording.ts. */
export function houseTheme(house: number, language: Language = "en", forSelf = true): string {
  if (!forSelf && NEUTRAL_HOUSE_THEMES[language][house]) return NEUTRAL_HOUSE_THEMES[language][house];
  const themes = language === "es" ? SPANISH_HOUSE_THEMES : HOUSE_THEMES;
  return themes[house - 1] ?? "";
}

export function ordinal(n: number, language: Language = "en"): string {
  if (language === "es") return `${n}.ª`;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
  return `${n}${suffix}`;
}
