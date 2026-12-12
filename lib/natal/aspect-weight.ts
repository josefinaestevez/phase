/**
 * How strong an aspect is, for ranking (#197): the weights of the two planets, the aspect's own weight
 * and how tight it is within its orb. Shared by every reading that ranks aspects (the synastry's key
 * contacts first); each passes the orbs it found the aspects with (comparisonOrb between two charts,
 * natalOrb within one). Dependency-free, so it runs in the browser.
 */
import type { AspectType, Planet } from "@/types";

/**
 * How much each planet weighs in an aspect: the Sun and Moon most, then the personal planets of
 * affection and drive, then talk, then the slower planets that colour a reading more than they shape
 * it. Saturn counts a little more than Jupiter: its contacts are often what holds things together, or
 * weighs on them.
 */
export const PLANET_WEIGHTS: Record<Planet, number> = {
  Sun: 5,
  Moon: 5,
  Venus: 4,
  Mars: 4,
  Mercury: 3,
  Saturn: 3,
  Jupiter: 2,
  Uranus: 1,
  Neptune: 1,
  Pluto: 1,
};

/** How much each aspect weighs: a meeting most, then the hard aspects, then the easy ones. */
export const ASPECT_WEIGHTS: Record<AspectType, number> = {
  conjunction: 1,
  opposition: 0.9,
  square: 0.85,
  trine: 0.8,
  sextile: 0.6,
};

/** The heaviest an aspect can be: an exact conjunction of the Sun and Moon. */
export const MAX_ASPECT_WEIGHT = 2 * PLANET_WEIGHTS.Sun;

const OUTER: readonly Planet[] = ["Uranus", "Neptune", "Pluto"];

/**
 * Whether an aspect is between two outer planets. They move so slowly that people born a few years
 * apart share them, so they describe a generation rather than a person or a bond.
 */
export const isGenerational = (a: Planet, b: Planet) => OUTER.includes(a) && OUTER.includes(b);

/** An angle (Ascendant or Midheaven) weighs as much as the Sun: it is the most personal point of a chart. */
export const ANGLE_WEIGHT = PLANET_WEIGHTS.Sun;

/** The two points' weights, times the aspect's weight, times how tight it is within `maxOrb`. */
function weigh(weightA: number, weightB: number, aspect: { type: AspectType; orb: number }, maxOrb: number) {
  const tightness = Math.max(0, 1 - aspect.orb / maxOrb);
  return (weightA + weightB) * ASPECT_WEIGHTS[aspect.type] * (0.5 + 0.5 * tightness);
}

/**
 * The two planets' weights, times the aspect's weight, times how tight it is: an exact aspect counts in
 * full, one at the edge of its orb (`orbFor`, the orbs it was found with) half.
 */
export function aspectWeight(
  a: Planet,
  b: Planet,
  aspect: { type: AspectType; orb: number },
  orbFor: (type: AspectType, a: Planet, b: Planet) => number
): number {
  return weigh(PLANET_WEIGHTS[a], PLANET_WEIGHTS[b], aspect, orbFor(aspect.type, a, b));
}

/**
 * The same for a planet on an angle (lib/natal/angle-contacts.ts), found within `maxOrb`. Opposite the
 * Ascendant or Midheaven is on the Descendant or IC, an angle too, so it weighs as a conjunction.
 */
export function angleContactWeight(planet: Planet, aspect: { orb: number }, maxOrb: number): number {
  return weigh(PLANET_WEIGHTS[planet], ANGLE_WEIGHT, { type: "conjunction", orb: aspect.orb }, maxOrb);
}
