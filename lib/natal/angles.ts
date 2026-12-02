/** Angle helpers with no dependencies, safe to import from client components. */

export function normalizeDegrees(deg: number): number {
  const value = deg % 360;
  return value < 0 ? value + 360 : value;
}

/** Forward arc from `from` to `to` along the zodiac, in [0, 360). */
export function forwardArc(from: number, to: number): number {
  return normalizeDegrees(to - from);
}
