import { describe, expect, it } from "vitest";
import { birthDetailsKey } from "@/lib/journal";
import {
  addedTimePlan,
  addedTimeToKeep,
  addingTimeAsks,
  dependsOnBirthTime,
  isBirthTime,
  savedReadingFits,
  withBirthTime,
} from "@/lib/readings/birth-time";
import { alex, alexDetails, me, myDetails, newDetails } from "@/lib/readings/test-fixtures";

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
});

describe("saving the added time", () => {
  it("belongs to the submitted person, even with edited details, so they're updated rather than saved twice", () => {
    // Alex picked in the form, then the details edited: the results link to nobody (or to whoever
    // else matches), but adding the time still belongs to Alex.
    expect(addedTimePlan(true, alex, undefined)).toEqual({ person: alex, saveTarget: alex });
    expect(addedTimePlan(true, null, alex)).toEqual({ person: alex, saveTarget: alex });
    expect(addedTimePlan(true, null, undefined)).toEqual({ person: null, saveTarget: undefined });
  });

  it("offers to update the same person it recalculates for (#81: picked Alex, edited to match Me, updated Alex as Me)", () => {
    const meWithoutTime = { ...me, birth_time: null };
    const plan = addedTimePlan(true, alex, meWithoutTime);
    expect(plan.person).toBe(alex);
    expect(plan.saveTarget).toBe(alex);
    // The box names Alex, and ticking it updates Alex's row under Alex's name, not Me's.
    expect(addedTimeToKeep(plan.saveTarget, true)).toEqual({ isSelf: false, name: "Alex" });
  });

  it("offers no update to guests, who still recalculate for the person", () => {
    expect(addedTimePlan(false, alex, undefined)).toEqual({ person: alex, saveTarget: undefined });
    expect(addedTimePlan(false, null, undefined)).toEqual({ person: null, saveTarget: undefined });
  });

  it('updates the person only when ticked, under their saved name (like "Update … saved details")', () => {
    expect(addedTimeToKeep(alex, true)).toEqual({ isSelf: false, name: "Alex" });
    expect(addedTimeToKeep({ ...me, birth_time: null }, true)).toEqual({ isSelf: true, name: "Jo" });
    expect(addedTimeToKeep(alex, false)).toBeNull();
    expect(addedTimeToKeep(undefined, true)).toBeNull();
  });
});

describe("today's saved reading", () => {
  it("stands in for the details it was calculated for", () => {
    expect(savedReadingFits({ birthTimeKnown: false, detailsKey: birthDetailsKey(alexDetails) }, alexDetails)).toBe(
      true
    );
    expect(savedReadingFits({ birthTimeKnown: true, detailsKey: birthDetailsKey(myDetails) }, myDetails)).toBe(true);
  });

  it("doesn't once a time is added, so adding a time gives a new reading and the saved one stays", () => {
    const withTime = { ...alexDetails, birthTime: "06:45" };
    expect(savedReadingFits({ birthTimeKnown: false, detailsKey: birthDetailsKey(alexDetails) }, withTime)).toBe(false);
    expect(savedReadingFits({ birthTimeKnown: true, detailsKey: birthDetailsKey(withTime) }, alexDetails)).toBe(false);
  });

  it("doesn't when the time or place changed (saved with 06:45, now 14:30)", () => {
    const saved = { birthTimeKnown: true, detailsKey: birthDetailsKey({ ...myDetails, birthTime: "06:45" }) };
    expect(savedReadingFits(saved, myDetails)).toBe(false);
    expect(savedReadingFits({ birthTimeKnown: true, detailsKey: birthDetailsKey(myDetails) }, newDetails)).toBe(false);
  });

  it("compares only whether a time was given for readings saved before the fingerprint", () => {
    expect(savedReadingFits({ birthTimeKnown: true }, myDetails)).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: false }, alexDetails)).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: false }, myDetails)).toBe(false);
    expect(savedReadingFits({ birthTimeKnown: true }, alexDetails)).toBe(false);
  });
});
