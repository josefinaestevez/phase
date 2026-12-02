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
