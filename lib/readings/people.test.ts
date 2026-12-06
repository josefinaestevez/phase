import { describe, expect, it } from "vitest";
import {
  choosesMine,
  findSavedPerson,
  linkedPersonId,
  matchingPerson,
  offersMine,
  ownDetails,
  resetKeepChoice,
  typedName,
} from "@/lib/readings/people";
import { alex, alexDetails, me, myDetails, newDetails } from "@/lib/readings/test-fixtures";

describe("own details", () => {
  it("finds the reader's own saved details and offers \"Mine\" only until they're saved", () => {
    expect(ownDetails([alex, me])).toBe(me);
    expect(ownDetails([alex])).toBeUndefined();
    expect(offersMine([alex, me])).toBe(false);
    expect(offersMine([alex])).toBe(true);
    expect(offersMine([])).toBe(true);
  });

  it('defaults new details to "Mine" until the reader\'s own are saved', () => {
    expect(choosesMine(true, {})).toBe(true);
    expect(choosesMine(true, { isMe: false })).toBe(false);
    expect(choosesMine(true, {}, false)).toBe(false);
    // Own details saved: new details are someone else's, whatever the earlier choice.
    expect(choosesMine(false, { isMe: true })).toBe(false);
    expect(choosesMine(false, {})).toBe(false);
  });

  it('keeps the "Mine" / "Someone else\'s" choice when the keep fields start over (#14: it reset to Mine)', () => {
    expect(resetKeepChoice({ keep: true, isMe: false, name: "Sam" })).toEqual({ keep: false, isMe: false, name: "" });
    expect(choosesMine(true, resetKeepChoice({ keep: true, isMe: false, name: "Sam" }))).toBe(false);
    expect(resetKeepChoice({ keep: true, name: "Sam" })).toEqual({ keep: false, isMe: undefined, name: "" });
  });
});

describe("typed name", () => {
  it("trims and caps the name typed for new details, and ignores it when a saved person is picked", () => {
    expect(typedName(null, "  Sam  ")).toBe("Sam");
    expect(typedName(null, "x".repeat(100))).toBe("x".repeat(80));
    expect(typedName(null, "   ")).toBeUndefined();
    expect(typedName(null, "")).toBeUndefined();
    expect(typedName(alex, "Sam")).toBeUndefined();
  });
});

describe("whose results", () => {
  const people = [me, alex];

  it("matches saved details, ignoring the name when none was typed", () => {
    expect(findSavedPerson(people, myDetails)).toBe(me);
    expect(findSavedPerson(people, alexDetails)).toBe(alex);
    expect(findSavedPerson(people, newDetails)).toBeUndefined();
    expect(findSavedPerson([], myDetails)).toBeUndefined();
  });

  it("requires a typed name to match too, ignoring case and spaces in the saved name", () => {
    expect(findSavedPerson(people, myDetails, "jo")).toBe(me);
    expect(findSavedPerson([{ ...me, name: " Jo " }], myDetails, "JO")).toEqual({ ...me, name: " Jo " });
  });

  it("doesn't show someone else's results as mine when they share my details (#14: \"testing 2\" shown as me)", () => {
    expect(findSavedPerson(people, myDetails, "testing 2")).toBeUndefined();
    expect(matchingPerson(people, myDetails, null, "testing 2")).toBeUndefined();
    expect(linkedPersonId(people, { submittedData: myDetails, submittedName: "testing 2" })).toBeUndefined();
  });

  it("links to the picked person while the details are still theirs, otherwise to whoever matches", () => {
    expect(matchingPerson(people, alexDetails, alex)).toBe(alex);
    // Picked Alex, then changed the details to mine: they're mine.
    expect(matchingPerson(people, myDetails, alex)).toBe(me);
    // Picked Alex, then changed them to details nobody saved.
    expect(matchingPerson(people, newDetails, alex)).toBeUndefined();
    expect(matchingPerson(people, newDetails, null, "Sam")).toBeUndefined();
  });

  it("prefers the person linked at submit or by a save, and matches a guest's results once people load", () => {
    expect(linkedPersonId(people, { resultProfile: alex.id, submittedData: myDetails })).toBe(alex.id);
    expect(linkedPersonId(people, { submittedData: myDetails })).toBe(me.id);
    expect(linkedPersonId([], { submittedData: myDetails })).toBeUndefined();
    expect(linkedPersonId(people, { submittedData: null })).toBeUndefined();
  });
});
