import { describe, expect, it } from "vitest";
import {
  ascendant,
  forwardArc,
  houseOf,
  midheaven,
  normalizeDegrees,
  placidusCusps,
  wholeSignCusps,
} from "./houses";

const OBLIQUITY = 23.44;

describe("normalizeDegrees / forwardArc", () => {
  it("wraps into [0, 360)", () => {
    expect(normalizeDegrees(-30)).toBe(330);
    expect(normalizeDegrees(725)).toBe(5);
  });

  it("measures the forward arc across 0° Aries", () => {
    expect(forwardArc(350, 10)).toBe(20);
    expect(forwardArc(10, 350)).toBe(340);
  });
});

describe("midheaven / ascendant", () => {
  it("puts 0° Aries on the MC when RAMC is 0, with Cancer rising at the equator", () => {
    expect(midheaven(0, OBLIQUITY)).toBeCloseTo(0, 9);
    expect(ascendant(0, OBLIQUITY, 0)).toBeCloseTo(90, 9);
  });

  it("keeps the Ascendant in the half of the zodiac after the MC, even beyond the polar circle", () => {
    for (const latitude of [-80, -60, 0, 45, 69.6, 80]) {
      for (let ramc = 0; ramc < 360; ramc += 7.5) {
        const arc = forwardArc(midheaven(ramc, OBLIQUITY), ascendant(ramc, OBLIQUITY, latitude));
        expect(arc).toBeGreaterThan(0);
        expect(arc).toBeLessThan(180);
      }
    }
  });
});

describe("placidusCusps", () => {
  it("returns twelve cusps in zodiacal order with opposite pairs 180° apart", () => {
    for (const latitude of [-60, -34.6, 0, 40, 52.5, 66]) {
      for (let ramc = 0; ramc < 360; ramc += 15) {
        const cusps = placidusCusps(ramc, OBLIQUITY, latitude);
        expect(cusps, `lat ${latitude}, RAMC ${ramc}`).not.toBeNull();
        const total = cusps!.reduce(
          (sum, cusp, i) => sum + forwardArc(cusp, cusps![(i + 1) % 12]),
          0
        );
        expect(total).toBeCloseTo(360, 6);
        for (let i = 0; i < 6; i++) {
          expect(forwardArc(cusps![i], cusps![i + 6])).toBeCloseTo(180, 6);
        }
      }
    }
  });

  it("is undefined beyond the polar circles", () => {
    expect(placidusCusps(100, OBLIQUITY, 67)).toBeNull();
    expect(placidusCusps(100, OBLIQUITY, -75)).toBeNull();
  });

  it("starts at the Ascendant and has the MC on the 10th cusp", () => {
    const cusps = placidusCusps(200, OBLIQUITY, 45)!;
    expect(cusps[0]).toBeCloseTo(ascendant(200, OBLIQUITY, 45), 9);
    expect(cusps[9]).toBeCloseTo(midheaven(200, OBLIQUITY), 9);
  });
});

describe("wholeSignCusps", () => {
  it("starts the 1st house at 0° of the rising sign", () => {
    expect(wholeSignCusps(306.48)).toEqual([300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270]);
    expect(wholeSignCusps(0)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]);
  });
});

describe("houseOf", () => {
  const cusps = [300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270];

  it("finds the house, including across 0° Aries", () => {
    expect(houseOf(305, cusps)).toBe(1);
    expect(houseOf(359.9, cusps)).toBe(2);
    expect(houseOf(0, cusps)).toBe(3);
    expect(houseOf(299.9, cusps)).toBe(12);
  });

  it("counts a planet exactly on a cusp in the house that starts there", () => {
    expect(houseOf(120, cusps)).toBe(7);
  });
});

describe("normalizeDegrees edge cases", () => {
  it("never returns 360 for tiny negative inputs", () => {
    expect(normalizeDegrees(-1e-14)).toBeLessThan(360);
    expect(normalizeDegrees(-1e-14)).toBeGreaterThanOrEqual(0);
    expect(normalizeDegrees(-360)).toBe(0);
    expect(normalizeDegrees(360)).toBe(0);
  });
});
