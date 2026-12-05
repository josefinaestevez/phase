import { describe, expect, it } from "vitest";
import {
  addedTimeToKeep, addingTimeAsks, dependsOnBirthTime, isBirthTime, savedReadingFits, timeSaveTarget, withBirthTime,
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

  it("asks first only when it would replace today's unsaved transits", () => {
    expect(addingTimeAsks("transits")).toBe(true);
    // Unsaved birth details carry over with the time, and are asked about later as usual.
    expect(addingTimeAsks("chart")).toBe(false);
    expect(addingTimeAsks(null)).toBe(false);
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
  it("stands in only for details with (or without) a time like it, so adding a time gives a new reading", () => {
    expect(savedReadingFits({ birthTimeKnown: false }, alexDetails)).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: true }, myDetails)).toBe(true);
    expect(savedReadingFits({ birthTimeKnown: false }, myDetails)).toBe(false);
    expect(savedReadingFits({ birthTimeKnown: true }, alexDetails)).toBe(false);
  });
});
