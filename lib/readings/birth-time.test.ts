import { describe, expect, it } from "vitest";
import {
  addedTimePerson, addedTimeToKeep, addingTimeAsks, dependsOnBirthTime, isBirthTime, sameNatalPositions, savedReadingFits,
  timeSaveTarget, withBirthTime,
} from "@/lib/readings/birth-time";
import { alex, alexDetails, me, myDetails } from "@/lib/readings/test-fixtures";

describe("what depends on the birth time", () => {
  it("marks results involving the natal Moon, which moves about 13° a day", () => {
    expect(dependsOnBirthTime("Moon")).toBe(true);
    expect(dependsOnBirthTime("Sun", "Moon")).toBe(true);
    expect(dependsOnBirthTime("Moon", "North Node")).toBe(true);
  });

  it("leaves the slower planets and the nodes alone", () => {
    expect(dependsOnBirthTime("Sun")).toBe(false);
    expect(dependsOnBirthTime("Mercury", "Venus")).toBe(false);
    expect(dependsOnBirthTime("Mars", "South Node")).toBe(false);
    expect(dependsOnBirthTime()).toBe(false);
  });
});

describe("adding a birth time", () => {
  it("accepts HH:MM between 00:00 and 23:59, as the API does", () => {
    for (const time of ["00:00", "07:05", "14:30", "23:59", " 09:15 "]) expect(isBirthTime(time)).toBe(true);
    for (const time of ["", "24:00", "7:05", "12:60", "12:30:00", "noon"]) expect(isBirthTime(time)).toBe(false);
  });

  it("keeps the other details and adds the time", () => {
    expect(withBirthTime(alexDetails, "06:45")).toEqual({ ...alexDetails, birthTime: "06:45" });
    expect(withBirthTime(alexDetails, " 06:45 ")).toEqual({ ...alexDetails, birthTime: "06:45" });
    expect(withBirthTime(alexDetails, "25:00")).toBeNull();
    expect(withBirthTime(alexDetails, "")).toBeNull();
  });

  it("asks about today's unsaved transits first, from either page", () => {
    // The question doesn't depend on the page: on Birth chart, adding a time replaces them too.
    expect(addingTimeAsks({ hasReading: true, readingSaved: false })).toBe("transits");
    expect(addingTimeAsks({ hasReading: true, readingSaved: true })).toBeNull();
    // No reading (a guest, sample results, today's saved reading): nothing to lose. Unsaved birth
    // details carry over with the time, and are asked about later as usual.
    expect(addingTimeAsks({ hasReading: false, readingSaved: false })).toBeNull();
  });

  it("keeps the submitted person, even with edited details, so they're updated rather than saved twice", () => {
    // Alex picked in the form, then the details edited: the results link to nobody (or to whoever
    // else matches), but adding the time still belongs to Alex.
    expect(addedTimePerson(alex, undefined)).toBe(alex);
    expect(addedTimePerson(alex, me)).toBe(alex);
    expect(addedTimePerson(null, alex)).toBe(alex);
    expect(addedTimePerson(null, undefined)).toBeNull();
  });
});

describe("saving the added time", () => {
  it("offers it only to a signed-in reader's saved person without a time", () => {
    expect(timeSaveTarget(true, alex)).toBe(alex);
    expect(timeSaveTarget(true, { ...me, birth_time: null })).toEqual({ ...me, birth_time: null });
    expect(timeSaveTarget(false, alex)).toBeUndefined();
    expect(timeSaveTarget(true, undefined)).toBeUndefined();
    expect(timeSaveTarget(true, me)).toBeUndefined();
  });

  it("updates the person only when ticked, under their saved name (like \"Update … saved details\")", () => {
    expect(addedTimeToKeep(alex, true)).toEqual({ isSelf: false, name: "Alex" });
    expect(addedTimeToKeep({ ...me, birth_time: null }, true)).toEqual({ isSelf: true, name: "Jo" });
    expect(addedTimeToKeep(alex, false)).toBeNull();
    expect(addedTimeToKeep(undefined, true)).toBeNull();
  });
});

describe("today's saved reading", () => {
  const sun = { planet: "Sun", longitude: 84.2 };
  const moon = { planet: "Moon", longitude: 211.5 };
  const atNoon = [sun, moon];
  const at0645 = [sun, { ...moon, longitude: 208.1 }];
  const at1400 = [sun, { ...moon, longitude: 212.3 }];
  const fresh = (natalPositions: typeof atNoon) => ({ provider: "ephemeris" as const, natalPositions });

  it("stands in for the same details: a time like it and the same natal positions", () => {
    expect(savedReadingFits({ birthTimeKnown: false, natalPositions: atNoon }, alexDetails, fresh(atNoon))).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: true, natalPositions: at1400 }, myDetails, fresh(at1400))).toBe(true);
  });

  it("doesn't once a time is added or removed, so adding a time gives a new reading", () => {
    expect(savedReadingFits({ birthTimeKnown: false, natalPositions: atNoon }, myDetails, fresh(at1400))).toBe(false);
    // Even at 12:00, where the positions match the noon ones, it's a reading with a time now.
    expect(savedReadingFits({ birthTimeKnown: false, natalPositions: atNoon }, { ...myDetails, birthTime: "12:00" }, fresh(atNoon))).toBe(false);
    expect(savedReadingFits({ birthTimeKnown: true, natalPositions: at1400 }, alexDetails, fresh(atNoon))).toBe(false);
  });

  it("doesn't when the time changed (06:45 saved, now 14:30): the Moon moved", () => {
    expect(savedReadingFits({ birthTimeKnown: true, natalPositions: at0645 }, myDetails, fresh(at1400))).toBe(false);
  });

  it("falls back to the time check for sample results, which can't be compared", () => {
    const sample = { provider: "mock" as const, natalPositions: [] };
    expect(savedReadingFits({ birthTimeKnown: true, natalPositions: at0645 }, myDetails, sample)).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: false, natalPositions: atNoon }, myDetails, sample)).toBe(false);
  });
});

describe("same natal positions", () => {
  it("matches the same bodies at the same longitudes, in any order, across 0° Aries", () => {
    expect(sameNatalPositions([{ planet: "Sun", longitude: 10 }, { planet: "Moon", longitude: 20 }],
      [{ planet: "Moon", longitude: 20.0004 }, { planet: "Sun", longitude: 10 }])).toBe(true);
    expect(sameNatalPositions([{ planet: "Moon", longitude: 359.9999 }], [{ planet: "Moon", longitude: 0.0001 }])).toBe(true);
    expect(sameNatalPositions([], [])).toBe(true);
  });

  it("doesn't match moved, missing or different bodies", () => {
    expect(sameNatalPositions([{ planet: "Moon", longitude: 20 }], [{ planet: "Moon", longitude: 20.01 }])).toBe(false);
    expect(sameNatalPositions([{ planet: "Moon", longitude: 20 }], [])).toBe(false);
    expect(sameNatalPositions([{ planet: "Moon", longitude: 20 }], [{ planet: "Sun", longitude: 20 }])).toBe(false);
  });
});
