import { describe, expect, it } from "vitest";
import { computeSynastry } from "./synastry";
import {
  contactScore,
  emphasizedHouses,
  isAngleContact,
  KEY_CONTACTS,
  keyContacts,
  synastryOverlay,
} from "./synastry-overlay";
import type { AspectType, BirthData, Planet, SynastryAngleContact, SynastryAspect } from "@/types";

const timed: BirthData = {
  birthDate: "1985-07-09",
  birthPlace: "Buenos Aires",
  birthTime: "15:20",
  lat: -34.6037,
  lon: -58.3816,
  timezone: "America/Argentina/Buenos_Aires",
};
const untimed: BirthData = {
  birthDate: "1990-06-15",
  birthPlace: "Paris",
  lat: 48.8566,
  lon: 2.3522,
  timezone: "Europe/Paris",
};

describe("synastryOverlay", () => {
  it("places each person's planets in the other's houses only where that chart has houses", () => {
    const overlay = synastryOverlay(computeSynastry(untimed, timed), { houseSystem: "placidus", nodeType: "true" });
    // The second chart has houses: the first person's planets fall in them.
    expect(overlay.aInB).toHaveLength(10);
    for (const { house } of overlay.aInB!) expect(house).toBeGreaterThanOrEqual(1);
    // The first has none, so the second person's planets can't be placed.
    expect(overlay.bInA).toBeUndefined();
  });

  it("follows the house system", () => {
    const reading = computeSynastry(timed, timed);
    const placidus = synastryOverlay(reading, { houseSystem: "placidus", nodeType: "true" });
    const wholeSign = synastryOverlay(reading, { houseSystem: "whole-sign", nodeType: "true" });
    expect(placidus.b.houses?.system).toBe("placidus");
    expect(wholeSign.b.houses?.system).toBe("whole-sign");
    // The same chart twice: every planet sits in its own house.
    expect(placidus.aInB).toEqual(placidus.a.planets.map(({ planet, house }) => ({ planet, house })));
  });

  it("groups the aspects by theme, in the page's order, leaving out empty themes", () => {
    const reading = computeSynastry(timed, untimed);
    const overlay = synastryOverlay(reading, { houseSystem: "placidus", nodeType: "true" });
    const order = ["attraction", "communication", "support", "friction"];
    expect(overlay.themes.map(({ theme }) => order.indexOf(theme))).toEqual(
      [...overlay.themes.map(({ theme }) => order.indexOf(theme))].sort()
    );
    expect(overlay.themes.flatMap(({ aspects }) => aspects)).toHaveLength(reading.aspects.length);
    for (const { theme, aspects } of overlay.themes) {
      expect(aspects.length).toBeGreaterThan(0);
      for (const aspect of aspects) expect(aspect.theme).toBe(theme);
    }
  });
});

describe("key contacts", () => {
  const settings = { houseSystem: "placidus", nodeType: "true" } as const;
  const { a: chartA, b: chartB } = synastryOverlay(computeSynastry(timed, timed), settings);
  const { a: noTimeA } = synastryOverlay(computeSynastry(untimed, timed), settings);
  const contact = (planetA: Planet, planetB: Planet, type: AspectType, orb: number): SynastryAspect => ({
    id: `a-${planetA}-${type}-b-${planetB}`,
    planetA,
    planetB,
    aspect: { type, orb },
    theme: "support",
  });

  it("weighs the planets, the aspect and how tight it is", () => {
    const score = (aspect: SynastryAspect) => contactScore(aspect, chartA, chartB);
    // An exact Sun–Moon conjunction is the strongest a contact can be.
    expect(score(contact("Sun", "Moon", "conjunction", 0))).toBe(10);
    // At the edge of its orb it counts half.
    expect(score(contact("Sun", "Moon", "conjunction", 6))).toBe(5);
    // The Sun and Moon weigh more than Jupiter and Mercury, a conjunction more than a sextile.
    expect(score(contact("Sun", "Moon", "trine", 1))).toBeGreaterThan(score(contact("Jupiter", "Mercury", "trine", 1)));
    expect(score(contact("Venus", "Mars", "conjunction", 1))).toBeGreaterThan(
      score(contact("Venus", "Mars", "sextile", 1))
    );
    expect(score(contact("Venus", "Mars", "square", 1))).toBeGreaterThan(score(contact("Venus", "Mars", "square", 4)));
  });

  it("counts a contact with a Moon cast without a birth time half", () => {
    const moon = contact("Moon", "Sun", "trine", 2);
    expect(contactScore(moon, noTimeA, chartB)).toBe(contactScore(moon, chartA, chartB) / 2);
    // Only the Moon moves enough in half a day to matter.
    const sun = contact("Sun", "Moon", "trine", 2);
    expect(contactScore(sun, noTimeA, chartB)).toBe(contactScore(sun, chartA, chartB));
  });

  it("leaves out contacts between two outer planets, which a generation shares", () => {
    const aspects = [contact("Neptune", "Neptune", "conjunction", 0), contact("Saturn", "Pluto", "square", 4)];
    expect(contactScore(aspects[0], chartA, chartB)).toBe(0);
    expect(keyContacts(aspects, chartA, chartB).map(({ id }) => id)).toEqual([aspects[1].id]);
  });

  it("ranks the strongest first, the tighter first on a tie, and keeps at most five", () => {
    const aspects = [
      contact("Jupiter", "Uranus", "sextile", 0.5),
      contact("Sun", "Venus", "trine", 3),
      contact("Venus", "Sun", "trine", 2),
      contact("Mercury", "Mercury", "square", 1),
      contact("Moon", "Moon", "conjunction", 2),
      contact("Mars", "Saturn", "opposition", 0.2),
      contact("Venus", "Mars", "sextile", 1),
    ];
    const ranked = keyContacts(aspects, chartA, chartB);
    expect(ranked).toHaveLength(KEY_CONTACTS);
    const scores = ranked.map((aspect) => contactScore(aspect, chartA, chartB));
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
    expect(ranked[0].id).toBe("a-Moon-conjunction-b-Moon");
    expect(ranked.map(({ id }) => id)).not.toContain("a-Jupiter-sextile-b-Uranus");
    expect(keyContacts(aspects, chartA, chartB, 2).map(({ id }) => id)).toEqual([
      "a-Moon-conjunction-b-Moon",
      "a-Mars-opposition-b-Saturn",
    ]);
  });

  it("are part of the overlay, taken from the comparison's own aspects", () => {
    const reading = computeSynastry(timed, untimed);
    const overlay = synastryOverlay(reading, settings);
    expect(overlay.keyContacts.length).toBeGreaterThan(0);
    expect(overlay.keyContacts.length).toBeLessThanOrEqual(KEY_CONTACTS);
    for (const aspect of overlay.keyContacts) expect(reading.aspects).toContain(aspect);
    expect(overlay.keyContacts).toEqual(keyContacts(reading.aspects, overlay.a, overlay.b));
  });
});

describe("angle contacts and emphasised houses", () => {
  const settings = { houseSystem: "placidus", nodeType: "true" } as const;

  it("puts each person's planets on the other's angles only where that chart has a birth time", () => {
    const overlay = synastryOverlay(computeSynastry(untimed, timed), settings);
    // The second chart has angles: the first person's planets can be on them.
    expect(overlay.aOnB).toBeDefined();
    expect(overlay.bOnA).toBeUndefined();
    // The same chart twice: the planets near its own angles are on them, conjunct.
    const same = synastryOverlay(computeSynastry(timed, timed), settings);
    for (const contact of same.aOnB!) {
      expect(contact.owner).toBe("a");
      expect(contact.id).toBe(`a-${contact.planet}-${contact.aspect.type}-b-${contact.angle}`);
      expect(contact.aspect.orb).toBeLessThanOrEqual(6);
    }
    expect(same.bOnA!.map(({ planet, angle, aspect }) => [planet, angle, aspect])).toEqual(
      same.aOnB!.map(({ planet, angle, aspect }) => [planet, angle, aspect])
    );
  });

  it("weighs an angle like the Sun, and counts an untimed Moon on one half", () => {
    const { a, b } = synastryOverlay(computeSynastry(timed, timed), settings);
    const { a: noTimeA } = synastryOverlay(computeSynastry(untimed, timed), settings);
    const onAngle = (planet: Planet, orb: number): SynastryAngleContact => ({
      id: `a-${planet}-conjunction-b-ascendant`,
      owner: "a",
      planet,
      angle: "ascendant",
      aspect: { type: "conjunction", orb },
    });
    const onSun: SynastryAspect = {
      id: "a-Venus-conjunction-b-Sun",
      planetA: "Venus",
      planetB: "Sun",
      aspect: { type: "conjunction", orb: 1 },
      theme: "attraction",
    };
    // Venus (4) and an angle (5, as the Sun), conjunct, 1° within a 5° orb.
    expect(contactScore(onAngle("Venus", 1), a, b)).toBeCloseTo(9 * (0.5 + 0.5 * (1 - 1 / 5)));
    expect(contactScore(onAngle("Moon", 1), noTimeA, b)).toBe(contactScore(onAngle("Moon", 1), a, b) / 2);
    const ranked = keyContacts([onSun, onAngle("Venus", 0.2), onAngle("Pluto", 4)], a, b);
    expect(ranked.map(({ id }) => id)).toEqual([
      "a-Venus-conjunction-b-ascendant",
      "a-Venus-conjunction-b-Sun",
      "a-Pluto-conjunction-b-ascendant",
    ]);
    expect(isAngleContact(ranked[0])).toBe(true);
    expect(isAngleContact(ranked[1])).toBe(false);
  });

  it("feeds the angle contacts into the key contacts", () => {
    const overlay = synastryOverlay(computeSynastry(timed, timed), settings);
    expect(overlay.keyContacts).toEqual(
      keyContacts([...overlay.aspects, ...overlay.aOnB!, ...overlay.bOnA!], overlay.a, overlay.b)
    );
  });

  it("marks houses with three or more of the other's planets, and the occupied relationship houses", () => {
    const placed = (houses: number[]) =>
      houses.map((house, i) => ({ planet: (["Sun", "Moon", "Venus", "Mars", "Saturn"] as Planet[])[i], house }));
    expect(emphasizedHouses(placed([7, 2, 2, 2, 11]))).toEqual([
      { house: 2, focus: true, relationship: false },
      { house: 7, focus: false, relationship: true },
    ]);
    expect(emphasizedHouses(placed([3, 4, 6, 9, 10]))).toEqual([]);
    expect(emphasizedHouses(placed([5, 5, 5, 1, 8]))).toEqual([
      { house: 1, focus: false, relationship: true },
      { house: 5, focus: true, relationship: true },
      { house: 8, focus: false, relationship: true },
    ]);
  });
});

describe("balance", () => {
  it("gives each person's balance and the two together, the Ascendant only with a birth time", () => {
    const overlay = synastryOverlay(computeSynastry(timed, untimed), { houseSystem: "placidus", nodeType: "true" });
    expect(overlay.balance.a.total).toBe(14);
    expect(overlay.balance.b.total).toBe(12);
    expect(overlay.balance.together.total).toBe(26);
    const sum = (counts: Record<string, number>) => Object.values(counts).reduce((x, y) => x + y, 0);
    expect(sum(overlay.balance.together.elements)).toBe(26);
    expect(sum(overlay.balance.together.modalities)).toBe(26);
  });
});
