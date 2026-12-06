import { describe, expect, it } from "vitest";
import { birthTimeCopy, lessAccurate } from "@/lib/birth-time-copy";

describe("missing birth time notice", () => {
  it("has the same texts in English and Spanish", () => {
    expect(Object.keys(birthTimeCopy.es).sort()).toEqual(Object.keys(birthTimeCopy.en).sort());
  });

  it("lists the Moon and transits to it on Transits", () => {
    expect(lessAccurate("en", "transits")).toEqual([birthTimeCopy.en.moon, birthTimeCopy.en.moonTransits]);
    expect(lessAccurate("es", "transits")[0]).toContain("13°");
  });

  it("adds the houses, Ascendant and Midheaven on Birth chart", () => {
    expect(lessAccurate("en", "chart")).toEqual([
      birthTimeCopy.en.moon,
      birthTimeCopy.en.moonAspects,
      birthTimeCopy.en.houses,
    ]);
    expect(lessAccurate("es", "chart")[2]).toMatch(/Ascendente.*Medio Cielo/);
  });
});
