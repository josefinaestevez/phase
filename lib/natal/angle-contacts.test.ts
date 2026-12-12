import { describe, expect, it } from "vitest";
import { findAngleContacts } from "./angle-contacts";

const angles = { ascendant: 10, midheaven: 280 };
const orb = () => 5;

describe("findAngleContacts", () => {
  it("finds planets on an angle or the point opposite it, tightest first", () => {
    const contacts = findAngleContacts(
      [
        { planet: "Venus", longitude: 12 }, // 2° from the Ascendant
        { planet: "Mars", longitude: 189 }, // 1° from the Descendant
        { planet: "Saturn", longitude: 99.5 }, // 0.5° from the IC
        { planet: "Sun", longitude: 50 }, // nowhere near
      ],
      angles,
      orb
    );
    expect(contacts).toEqual([
      { planet: "Saturn", angle: "midheaven", aspect: { type: "opposition", orb: 0.5 } },
      { planet: "Mars", angle: "ascendant", aspect: { type: "opposition", orb: 1 } },
      { planet: "Venus", angle: "ascendant", aspect: { type: "conjunction", orb: 2 } },
    ]);
  });

  it("measures across 0° Aries and keeps to the orb it is given", () => {
    expect(findAngleContacts([{ planet: "Moon", longitude: 357 }], angles, orb)).toEqual([]);
    expect(findAngleContacts([{ planet: "Moon", longitude: 357 }], { ascendant: 1, midheaven: 270 }, orb)).toEqual([
      { planet: "Moon", angle: "ascendant", aspect: { type: "conjunction", orb: 4 } },
    ]);
    expect(findAngleContacts([{ planet: "Moon", longitude: 357 }], { ascendant: 1, midheaven: 270 }, () => 3)).toEqual(
      []
    );
  });
});
