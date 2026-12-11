/**
 * Orbs for aspects within the birth chart. Transits keep their own orbs
 * (lib/transits: 8°, 6° for sextiles).
 *
 * Common natal convention: the Sun and Moon (the luminaries) get wider orbs,
 * and sextiles, the weakest major aspect, a tighter one.
 */
import type { AspectType, Planet } from "@/types";

export const NATAL_ASPECT_ANGLES: Record<AspectType, number> = {
  conjunction: 0,
  sextile: 60,
  square: 90,
  trine: 120,
  opposition: 180,
};

/** Maximum orb in degrees: [with the Sun or Moon involved, between other planets]. */
export const NATAL_ORBS: Record<AspectType, { luminary: number; other: number }> = {
  conjunction: { luminary: 10, other: 8 },
  sextile: { luminary: 7, other: 6 },
  square: { luminary: 10, other: 8 },
  trine: { luminary: 10, other: 8 },
  opposition: { luminary: 10, other: 8 },
};

const isLuminary = (planet: Planet) => planet === "Sun" || planet === "Moon";

export function natalOrb(type: AspectType, a: Planet, b: Planet): number {
  const orbs = NATAL_ORBS[type];
  return isLuminary(a) || isLuminary(b) ? orbs.luminary : orbs.other;
}

/**
 * Orbs for aspects between two charts (a solar return against the birth chart): tighter than within
 * one chart, since every pair of planets is compared and wide orbs would list most of them.
 */
export const COMPARISON_ORBS: Record<AspectType, { luminary: number; other: number }> = {
  conjunction: { luminary: 6, other: 5 },
  sextile: { luminary: 4, other: 3 },
  square: { luminary: 6, other: 5 },
  trine: { luminary: 6, other: 5 },
  opposition: { luminary: 6, other: 5 },
};

export function comparisonOrb(type: AspectType, a: Planet, b: Planet): number {
  const orbs = COMPARISON_ORBS[type];
  return isLuminary(a) || isLuminary(b) ? orbs.luminary : orbs.other;
}

/**
 * Orb for a planet conjunct a lunar node. Nodes are points, not bodies, so
 * only conjunctions count (conjunct the South Node is the same as opposite
 * the North Node), with a tight orb.
 */
export const NODE_ORB = 5;
