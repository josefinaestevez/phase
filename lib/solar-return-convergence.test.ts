import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/transits/ephemeris-provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/transits/ephemeris-provider")>();
  let calls = 0;
  // The first call reads the natal Sun; every later one is non-finite, so Newton's method can't settle.
  return { ...actual, getEclipticLongitude: () => (calls++ === 0 ? 80 : Number.NaN) };
});

import { solarReturnMoment } from "./solar-return";

describe("solarReturnMoment", () => {
  it("throws instead of returning a guess when it doesn't converge", () => {
    expect(() => solarReturnMoment(new Date("1990-06-15T12:00:00Z"), 2026)).toThrow(/did not converge/);
  });
});
