import type { Language } from "./language";
import { ASPECT_TONE, fallbackPrompt, reflectionPrompts } from "./reflection-prompts";
import type { Transit } from "@/types";

/**
 * A curated question for today, chosen from the strongest transit. `transits` come sorted
 * strongest first (see the ephemeris provider), so the first one decides. Without AI.
 */
export function pickReflectionPrompt(transits: readonly Transit[], language: Language): string {
  const strongest = transits[0];
  if (!strongest) return fallbackPrompt[language];
  return reflectionPrompts[language][strongest.natalPlanet][ASPECT_TONE[strongest.aspect.type]];
}
