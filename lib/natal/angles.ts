/** Angle helpers with no dependencies, safe to import from client components. */

/** Wraps into [0, 360). A tiny negative input would round to 360 after adding 360, so wrap again. */
export function normalizeDegrees(deg: number): number {
  const value = deg % 360;
  return value < 0 ? (value + 360) % 360 : value + 0; // + 0 turns -0 into 0
}

/** Forward arc from `from` to `to` along the zodiac, in [0, 360). */
export function forwardArc(from: number, to: number): number {
  return normalizeDegrees(to - from);
}

/** The house (1–12) containing `longitude`, given twelve cusps in zodiacal order. */
export function houseOf(longitude: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    if (forwardArc(start, longitude) < forwardArc(start, end)) return i + 1;
  }
  // Only reachable through floating-point edge cases on a cusp.
  return 1;
}
