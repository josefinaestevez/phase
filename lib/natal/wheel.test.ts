import { describe, expect, it } from "vitest";
import { forwardArc } from "./houses";
import { spreadLongitudes } from "./wheel";

function minimumGap(positions: number[]): number {
  const sorted = [...positions].sort((a, b) => a - b);
  return Math.min(...sorted.map((p, i) => forwardArc(p, sorted[(i + 1) % sorted.length])));
}

describe("spreadLongitudes", () => {
  it("leaves well-separated bodies where they are", () => {
    expect(spreadLongitudes([10, 100, 200], 8)).toEqual([10, 100, 200]);
  });

  it("spreads a tight cluster evenly around its centre", () => {
    const spread = spreadLongitudes([100, 101, 102], 8);
    expect(spread[0]).toBeCloseTo(93, 9);
    expect(spread[1]).toBeCloseTo(101, 9);
    expect(spread[2]).toBeCloseTo(109, 9);
  });

  it("handles a cluster across 0° Aries and keeps input order", () => {
    const spread = spreadLongitudes([359, 1, 180], 8);
    expect(minimumGap(spread)).toBeGreaterThanOrEqual(8 - 1e-9);
    expect(forwardArc(spread[0], spread[1])).toBeCloseTo(8, 9);
    expect(spread[2]).toBe(180);
  });

  it("merges neighbouring clusters until nothing overlaps", () => {
    const longitudes = [10, 12, 14, 20, 22, 24, 30, 31, 200, 201];
    const spread = spreadLongitudes(longitudes, 8);
    expect(minimumGap(spread)).toBeGreaterThanOrEqual(8 - 1e-9);
    // Zodiacal order is preserved within the crowded run.
    for (let i = 0; i < 7; i++) {
      expect(forwardArc(spread[i], spread[i + 1])).toBeLessThan(180);
    }
  });

  it("refuses an impossible layout", () => {
    expect(() =>
      spreadLongitudes(
        Array.from({ length: 10 }, (_, i) => i),
        40
      )
    ).toThrow();
  });
});
