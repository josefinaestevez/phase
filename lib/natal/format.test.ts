import { describe, expect, it } from "vitest";
import { formatDegree, toZodiacDegree } from "./format";

describe("toZodiacDegree", () => {
  it("splits a longitude into sign, degrees and minutes", () => {
    expect(toZodiacDegree(101.6464)).toEqual({ sign: "Cancer", degrees: 11, minutes: 39 });
    expect(toZodiacDegree(0)).toEqual({ sign: "Aries", degrees: 0, minutes: 0 });
  });

  it("rounds into the next sign instead of showing 30°", () => {
    expect(toZodiacDegree(59.999)).toEqual({ sign: "Gemini", degrees: 0, minutes: 0 });
    expect(toZodiacDegree(359.999)).toEqual({ sign: "Aries", degrees: 0, minutes: 0 });
  });
});

describe("formatDegree", () => {
  it("pads the minutes", () => {
    expect(formatDegree({ sign: "Leo", degrees: 4, minutes: 5 })).toBe("4°05′");
  });
});
