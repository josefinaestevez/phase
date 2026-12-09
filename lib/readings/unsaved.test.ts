import { describe, expect, it } from "vitest";
import type { Profile } from "@/lib/profiles";
import { choosesMine, linkedPersonId, matchingPerson, offersMine, typedName } from "@/lib/readings/people";
import { detailsToKeep, type DetailsSaveStatus } from "@/lib/readings/save";
import {
  leaveAsksName,
  leaveDetailsDefaults,
  leaveError,
  leaveQuestion,
  leaveSaveAction,
  leaveSaveChoice,
  unsavedOnPage,
  type ReadingsView,
} from "@/lib/readings/unsaved";
import { detailsForSelf, ownResults } from "@/lib/readings/wording";
import { alex, alexDetails, me, newDetails } from "@/lib/readings/test-fixtures";
import { profileBirthData } from "@/lib/profiles";

const page = {
  hasReading: true,
  readingSaved: false,
  signedIn: true,
  hasSubmittedData: true,
  peopleLoaded: true,
} as const;

describe("what's unsaved", () => {
  it("on Transits, today's transits until they're in the journal", () => {
    expect(unsavedOnPage("transits", page)).toBe("transits");
    expect(unsavedOnPage("transits", { ...page, readingSaved: true })).toBeNull();
    // No reading to save: a guest, today's saved reading, or no transits yet.
    expect(unsavedOnPage("transits", { ...page, hasReading: false })).toBeNull();
    // Unsaved details alone aren't asked about on Transits.
    expect(unsavedOnPage("transits", { ...page, readingSaved: true, detailsSave: "failed" })).toBeNull();
  });

  it("on Birth chart, birth details until they're saved or turn out to be someone's", () => {
    expect(unsavedOnPage("chart", page)).toBe("chart");
    expect(unsavedOnPage("chart", { ...page, linkedPersonId: alex.id })).toBeNull();
    expect(unsavedOnPage("chart", { ...page, detailsSave: "saved" })).toBeNull();
    for (const detailsSave of ["saving", "failed", "duplicate", "selfExists"] as const) {
      expect(unsavedOnPage("chart", { ...page, detailsSave })).toBe("chart");
    }
    // A reading saved to the journal doesn't save the details.
    expect(unsavedOnPage("chart", { ...page, readingSaved: true })).toBe("chart");
  });

  it("on Birth chart, nothing for guests, before submitting, or before saved people load", () => {
    expect(unsavedOnPage("chart", { ...page, signedIn: false })).toBeNull();
    expect(unsavedOnPage("chart", { ...page, hasSubmittedData: false })).toBeNull();
    expect(unsavedOnPage("chart", { ...page, peopleLoaded: false })).toBeNull();
  });
});

describe("what's unsaved on Solar return", () => {
  const withReturn = { ...page, hasReturn: true, returnSaved: false };

  it("asks about the return until it's in the journal, before the birth details", () => {
    expect(unsavedOnPage("solar-return", withReturn)).toBe("solar-return");
    // Once it's saved, unsaved birth details are asked about as on Birth chart.
    expect(unsavedOnPage("solar-return", { ...withReturn, returnSaved: true })).toBe("chart");
    expect(unsavedOnPage("solar-return", { ...withReturn, returnSaved: true, linkedPersonId: alex.id })).toBeNull();
  });

  it("asks only about the details when there's no return to save", () => {
    expect(unsavedOnPage("solar-return", page)).toBe("chart");
    expect(unsavedOnPage("solar-return", { ...page, signedIn: false })).toBeNull();
  });

  it("doesn't ask on the other pages", () => {
    expect(unsavedOnPage("transits", { ...withReturn, hasReading: false })).toBeNull();
    expect(unsavedOnPage("chart", { ...withReturn, linkedPersonId: alex.id })).toBeNull();
  });

  it("saves the return, with no details, from the dialog", () => {
    expect(leaveSaveAction("solar-return", null)).toBe("saveReading");
    expect(leaveSaveChoice("solar-return", null, { isMe: true, canBeMe: true, name: "x" })).toBeUndefined();
    expect(leaveAsksName("solar-return", null)).toBe(false);
    expect(leaveError("solar-return", undefined, true)).toBe("saveFailed");
    expect(leaveError("solar-return", undefined, true, true)).toBe("journalFull");
  });
});

describe("the leave dialog", () => {
  it("asks the question of the page it opened on (#14: the question changed under the reader)", () => {
    // Opened on Birth chart with unsaved details; the page then reports unsaved transits.
    const question = leaveQuestion(unsavedOnPage("chart", page));
    expect(unsavedOnPage("transits", page)).toBe("transits");
    expect(question).toBe("chart");
    expect(leaveAsksName(question, null)).toBe(true);
    expect(leaveSaveAction(question, null)).toBe("saveDetails");
    // Asked with nothing unsaved (e.g. Sign out racing a save): the reading question.
    expect(leaveQuestion(null)).toBe("transits");
  });

  it('defaults "mine" only for details submitted as the reader\'s own (#14)', () => {
    expect(leaveDetailsDefaults([], true, "Jo")).toEqual({ canBeMe: true, defaultIsMe: true, defaultName: "Jo" });
    expect(leaveDetailsDefaults([alex], false, "Sam")).toEqual({
      canBeMe: true,
      defaultIsMe: false,
      defaultName: "Sam",
    });
    expect(leaveDetailsDefaults([me], true, undefined)).toEqual({
      canBeMe: false,
      defaultIsMe: false,
      defaultName: undefined,
    });
  });

  it("asks for a name only for new details on Birth chart", () => {
    expect(leaveAsksName("chart", null)).toBe(true);
    expect(leaveAsksName("chart", alex)).toBe(false);
    expect(leaveAsksName("transits", null)).toBe(false);
  });

  it("saves the reading on Transits, and new or updated details on Birth chart", () => {
    const answers = { isMe: true, canBeMe: true, name: "Jo" };
    expect(leaveSaveChoice("transits", null, answers)).toBeUndefined();
    expect(leaveSaveChoice("chart", null, answers)).toEqual({ isSelf: true, name: "Jo" });
    expect(leaveSaveChoice("chart", null, { ...answers, isMe: false })).toEqual({ isSelf: false, name: "Jo" });
    // "Mine" isn't offered once the reader's own are saved, so a stale tick saves someone else.
    expect(leaveSaveChoice("chart", null, { ...answers, canBeMe: false })).toEqual({ isSelf: false, name: "Jo" });
    expect(leaveSaveChoice("chart", alex, answers)).toEqual({ isSelf: false, name: "Alex" });
    expect(leaveSaveChoice("chart", me, { ...answers, isMe: false })).toEqual({ isSelf: true, name: "Jo" });
  });

  it("labels Save for what it stores", () => {
    expect(leaveSaveAction("transits", alex)).toBe("saveReading");
    expect(leaveSaveAction("chart", null)).toBe("saveDetails");
    expect(leaveSaveAction("chart", me)).toBe("updateMine");
    expect(leaveSaveAction("chart", alex)).toBe("updatePerson");
  });

  it("shows how the details save went on Birth chart, and a failed reading save on Transits", () => {
    expect(leaveError("chart", "failed", false)).toBe("leaveChartFailed");
    expect(leaveError("chart", "duplicate", false)).toBe("duplicate");
    expect(leaveError("chart", "selfExists", false)).toBe("selfExists");
    for (const status of [undefined, "saving", "saved"] as const)
      expect(leaveError("chart", status, true)).toBeUndefined();
    expect(leaveError("transits", "failed", false)).toBeUndefined();
    expect(leaveError("transits", undefined, true)).toBe("saveFailed");
    expect(leaveError("chart", "full", false)).toBe("full");
    expect(leaveError("transits", undefined, true, true)).toBe("journalFull");
  });
});

/**
 * Every combination of: own details saved or not, a person picked or not, a name typed or not, and
 * the page. Runs a form submit through the rules as TransitsView does, then what the page asks
 * before leaving (before any details save finishes).
 */
describe("a form submit, by combination", () => {
  type Row = {
    ownSaved: boolean;
    picked: boolean;
    typed: boolean;
    keep: { isSelf: boolean; name: string } | null;
    forSelf: boolean;
    linked?: string;
    chartUnsaved: boolean;
    leave: { canBeMe: boolean; defaultIsMe: boolean; defaultName?: string };
    chartSave: ReturnType<typeof leaveSaveAction>;
  };
  const rows: Row[] = [
    // Own details not saved: new details are "Mine" by default and always saved.
    {
      ownSaved: false,
      picked: false,
      typed: false,
      keep: { isSelf: true, name: "Me" },
      forSelf: true,
      chartUnsaved: true,
      leave: { canBeMe: true, defaultIsMe: true },
      chartSave: "saveDetails",
    },
    {
      ownSaved: false,
      picked: false,
      typed: true,
      keep: { isSelf: true, name: "Sam" },
      forSelf: true,
      chartUnsaved: true,
      leave: { canBeMe: true, defaultIsMe: true, defaultName: "Sam" },
      chartSave: "saveDetails",
    },
    {
      ownSaved: false,
      picked: true,
      typed: false,
      keep: null,
      forSelf: false,
      linked: alex.id,
      chartUnsaved: false,
      leave: { canBeMe: true, defaultIsMe: false },
      chartSave: "updatePerson",
    },
    {
      ownSaved: false,
      picked: true,
      typed: true,
      keep: null,
      forSelf: false,
      linked: alex.id,
      chartUnsaved: false,
      leave: { canBeMe: true, defaultIsMe: false },
      chartSave: "updatePerson",
    },
    // Own details saved: new details are someone else's, saved only when ticked.
    {
      ownSaved: true,
      picked: false,
      typed: false,
      keep: null,
      forSelf: false,
      chartUnsaved: true,
      leave: { canBeMe: false, defaultIsMe: false },
      chartSave: "saveDetails",
    },
    {
      ownSaved: true,
      picked: false,
      typed: true,
      keep: null,
      forSelf: false,
      chartUnsaved: true,
      leave: { canBeMe: false, defaultIsMe: false, defaultName: "Sam" },
      chartSave: "saveDetails",
    },
    {
      ownSaved: true,
      picked: true,
      typed: false,
      keep: null,
      forSelf: false,
      linked: alex.id,
      chartUnsaved: false,
      leave: { canBeMe: false, defaultIsMe: false },
      chartSave: "updatePerson",
    },
    {
      ownSaved: true,
      picked: true,
      typed: true,
      keep: null,
      forSelf: false,
      linked: alex.id,
      chartUnsaved: false,
      leave: { canBeMe: false, defaultIsMe: false },
      chartSave: "updatePerson",
    },
  ];

  for (const row of rows) {
    for (const view of ["transits", "chart"] as ReadingsView[]) {
      const title =
        `own details ${row.ownSaved ? "saved" : "not saved"}, ${row.picked ? "Alex picked" : "no one picked"}, ` +
        `${row.typed ? "a name typed" : "no name"}, on ${view === "chart" ? "Birth chart" : "Transits"}`;
      it(title, () => {
        const people: Profile[] = row.ownSaved ? [me, alex] : [alex];
        const picked = row.picked ? alex : null;
        const data = picked ? profileBirthData(picked) : newDetails;
        const choice = { keep: false, name: row.typed ? " Sam " : "" };
        const isMe = choosesMine(offersMine(people), choice);
        const name = typedName(picked, choice.name);

        const keep = detailsToKeep({ fromForm: true, signedIn: true, picked, choice, isMe, name, meName: "Me" });
        expect(keep).toEqual(row.keep);
        const forSelf = detailsForSelf(true, picked, isMe);
        expect(forSelf).toBe(row.forSelf);
        const resultProfile = matchingPerson(people, data, picked, name)?.id;
        const linked = linkedPersonId(people, { resultProfile, submittedData: data, submittedName: name });
        expect(linked).toBe(row.linked);
        expect(
          ownResults(
            true,
            people.find((p) => p.id === linked),
            forSelf
          )
        ).toBe(row.forSelf);

        const detailsSave: DetailsSaveStatus | undefined = keep ? "saving" : undefined;
        const unsaved = unsavedOnPage(view, { ...page, linkedPersonId: linked, detailsSave });
        expect(unsaved).toBe(view === "transits" ? "transits" : row.chartUnsaved ? "chart" : null);

        const question = leaveQuestion(unsaved);
        expect(leaveDetailsDefaults(people, forSelf, name)).toEqual({ defaultName: undefined, ...row.leave });
        expect(leaveSaveAction(question, picked)).toBe(
          view === "chart" && row.chartUnsaved ? row.chartSave : "saveReading"
        );
        // What Save would do for these details on Birth chart (e.g. once the picked person's are changed).
        expect(leaveSaveAction("chart", picked)).toBe(row.chartSave);
      });
    }
  }

  it("treats details that only match a saved person by birth data as theirs when no name is typed", () => {
    const people = [me, alex];
    expect(
      linkedPersonId(people, {
        resultProfile: matchingPerson(people, alexDetails, null)?.id,
        submittedData: alexDetails,
      })
    ).toBe(alex.id);
  });
});
