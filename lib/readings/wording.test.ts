import { describe, expect, it } from "vitest";
import { choosesMine, findSavedPerson, offersMine, typedName } from "@/lib/readings/people";
import { detailsForSelf, ownResults } from "@/lib/readings/wording";
import { alex, me, myDetails, newDetails } from "@/lib/readings/test-fixtures";

describe("\"your\" or neutral wording", () => {
  it("always says \"your\" to guests", () => {
    expect(detailsForSelf(false, alex, false)).toBe(true);
    expect(ownResults(false, alex, false)).toBe(true);
  });

  it("words the form for the picked person, otherwise for the \"Mine\" choice", () => {
    expect(detailsForSelf(true, me, false)).toBe(true);
    expect(detailsForSelf(true, alex, true)).toBe(false);
    expect(detailsForSelf(true, null, true)).toBe(true);
    expect(detailsForSelf(true, null, false)).toBe(false);
  });

  it("words new details as someone else's once the reader's own are saved", () => {
    expect(detailsForSelf(true, null, choosesMine(offersMine([me]), { isMe: true }))).toBe(false);
    expect(detailsForSelf(true, null, choosesMine(offersMine([alex]), {}))).toBe(true);
  });

  it("words results for the linked person, otherwise as submitted", () => {
    expect(ownResults(true, me, false)).toBe(true);
    expect(ownResults(true, alex, true)).toBe(false);
    expect(ownResults(true, undefined, true)).toBe(true);
    expect(ownResults(true, undefined, false)).toBe(false);
  });

  it("keeps someone else's results neutral when they share my details under another name (#14)", () => {
    const name = typedName(null, "testing 2");
    const linked = findSavedPerson([me], myDetails, name);
    expect(ownResults(true, linked, detailsForSelf(true, null, false))).toBe(false);
    expect(ownResults(true, findSavedPerson([me], newDetails), true)).toBe(true);
  });
});
