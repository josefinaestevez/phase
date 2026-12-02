/**
 * Layout helpers for the chart wheel. Pure functions so they can be tested
 * without rendering.
 */
import { forwardArc, normalizeDegrees } from "./angles";

/**
 * Display longitudes for glyphs placed around a circle so that no two are
 * closer than `minSeparation` degrees. Bodies keep their zodiacal order;
 * a crowded group is spread evenly around its own centre, and groups merge
 * until none overlap. Returns positions in the input order.
 */
export function spreadLongitudes(longitudes: number[], minSeparation: number): number[] {
  const n = longitudes.length;
  if (n < 2) return longitudes.map(normalizeDegrees);
  if (n * minSeparation >= 360) throw new Error("Too many glyphs for the separation");

  // Cut the circle at its widest gap so the rest can be handled as a line.
  const order = longitudes
    .map((longitude, index) => ({ longitude: normalizeDegrees(longitude), index }))
    .sort((a, b) => a.longitude - b.longitude);
  let cut = 0;
  let widest = -1;
  order.forEach((point, i) => {
    const gap = forwardArc(point.longitude, order[(i + 1) % n].longitude);
    if (gap > widest) {
      widest = gap;
      cut = (i + 1) % n;
    }
  });
  const line = [...order.slice(cut), ...order.slice(0, cut)];
  const base = line[0].longitude;
  const positions = line.map((point) => base + forwardArc(base, point.longitude));

  type Group = { sum: number; count: number };
  let groups: Group[] = positions.map((p) => ({ sum: p, count: 1 }));
  const first = (g: Group) => g.sum / g.count - ((g.count - 1) / 2) * minSeparation;
  const last = (g: Group) => g.sum / g.count + ((g.count - 1) / 2) * minSeparation;

  let merged = true;
  while (merged) {
    merged = false;
    const next: Group[] = [];
    for (const group of groups) {
      const previous = next[next.length - 1];
      if (previous && last(previous) + minSeparation > first(group) + 1e-9) {
        previous.sum += group.sum;
        previous.count += group.count;
        merged = true;
      } else {
        next.push({ ...group });
      }
    }
    groups = next;
  }

  const spread: number[] = new Array(n);
  let k = 0;
  for (const group of groups) {
    for (let i = 0; i < group.count; i++, k++) {
      spread[line[k].index] = normalizeDegrees(first(group) + i * minSeparation);
    }
  }
  return spread;
}
