import { describe, expect, it } from "vitest";
import { choosesMine, offersMine, typedName, type KeepChoice } from "@/lib/readings/people";
import { detailsToKeep, keepFieldsState } from "@/lib/readings/save";
import { alex, me } from "@/lib/readings/test-fixtures";
import type { Profile } from "@/lib/profiles";

/** Runs the submit rules as TransitsView does. */
function keepOnSubmit(
  people: Profile[],
  picked: Profile | null,
  choice: KeepChoice,
  { fromForm = true, signedIn = true } = {}
) {
  return detailsToKeep({
    fromForm,
    signedIn,
    picked,
    choice,
    isMe: choosesMine(offersMine(people), choice),
    name: typedName(picked, choice.name),
    meName: "Me",
  });
}

describe("what to save on submit", () => {
  it("saves nothing for guests or when switching person from the results", () => {
    expect(keepOnSubmit([], null, { keep: true, name: "Sam" }, { signedIn: false })).toBeNull();
    expect(keepOnSubmit([], null, { keep: true, name: "Sam" }, { fromForm: false })).toBeNull();
    expect(keepOnSubmit([me], me, { keep: true, name: "" }, { fromForm: false })).toBeNull();
  });

  describe("own details not saved", () => {
    it('always saves the reader\'s own new details ("Mine"), named "Me" unless a name was typed', () => {
      expect(keepOnSubmit([], null, { keep: false, name: "" })).toEqual({ isSelf: true, name: "Me" });
      expect(keepOnSubmit([], null, { keep: false, name: "  Jo " })).toEqual({ isSelf: true, name: "Jo" });
      expect(keepOnSubmit([alex], null, { keep: false, isMe: true, name: "" })).toEqual({ isSelf: true, name: "Me" });
    });

    it("saves someone else's details only when ticked and named", () => {
      expect(keepOnSubmit([], null, { keep: true, isMe: false, name: "Sam" })).toEqual({ isSelf: false, name: "Sam" });
      expect(keepOnSubmit([], null, { keep: false, isMe: false, name: "Sam" })).toBeNull();
      expect(keepOnSubmit([], null, { keep: true, isMe: false, name: "  " })).toBeNull();
    });

    it("updates a picked person only when ticked, under their saved name", () => {
      expect(keepOnSubmit([alex], alex, { keep: true, isMe: false, name: "typed" })).toEqual({
        isSelf: false,
        name: "Alex",
      });
      expect(keepOnSubmit([alex], alex, { keep: false, isMe: false, name: "" })).toBeNull();
    });
  });

  describe("own details saved", () => {
    it("treats new details as someone else's: saved only when ticked and named", () => {
      expect(keepOnSubmit([me], null, { keep: true, name: "Sam" })).toEqual({ isSelf: false, name: "Sam" });
      // A "Mine" choice left over from before the reader's own were saved doesn't save a second "me".
      expect(keepOnSubmit([me], null, { keep: false, isMe: true, name: "" })).toBeNull();
      expect(keepOnSubmit([me], null, { keep: true, name: "" })).toBeNull();
    });

    it("updates the reader's own details (Update) or another person's only when ticked", () => {
      expect(keepOnSubmit([me, alex], me, { keep: true, name: "" })).toEqual({ isSelf: true, name: "Jo" });
      expect(keepOnSubmit([me, alex], alex, { keep: true, name: "" })).toEqual({ isSelf: false, name: "Alex" });
      expect(keepOnSubmit([me, alex], me, { keep: false, name: "" })).toBeNull();
    });
  });
});

describe("the form's keep fields", () => {
  it("follows the picked person, whatever the earlier choice", () => {
    expect(
      keepFieldsState({
        picked: alex,
        hasOwnDetails: false,
        choice: { keep: true, isMe: true, name: "" },
        defaultIsMe: true,
      })
    ).toEqual({ isMe: false, alwaysKept: false, nameRequired: true });
    expect(
      keepFieldsState({ picked: me, hasOwnDetails: true, choice: { keep: false, name: "" }, defaultIsMe: false })
    ).toEqual({ isMe: true, alwaysKept: false, nameRequired: false });
  });

  it("always keeps the reader's own new details, so no name or tick is needed", () => {
    expect(
      keepFieldsState({ picked: null, hasOwnDetails: false, choice: { keep: true, name: "" }, defaultIsMe: true })
    ).toEqual({ isMe: true, alwaysKept: true, nameRequired: false });
  });

  it("requires a name for someone else's details only when ticked", () => {
    expect(
      keepFieldsState({
        picked: null,
        hasOwnDetails: false,
        choice: { keep: true, isMe: false, name: "" },
        defaultIsMe: true,
      })
    ).toEqual({ isMe: false, alwaysKept: false, nameRequired: true });
    expect(
      keepFieldsState({
        picked: null,
        hasOwnDetails: true,
        choice: { keep: false, isMe: true, name: "" },
        defaultIsMe: false,
      })
    ).toEqual({ isMe: false, alwaysKept: false, nameRequired: false });
  });
});
