import type { Profile } from "@/lib/profiles";
import { offersMine } from "@/lib/readings/people";
import type { DetailsChoice, DetailsSaveStatus } from "@/lib/readings/save";

/** The readings pages, which share their results. */
export type ReadingsView = "transits" | "chart" | "solar-return";

/**
 * What the page would lose if the reader left it now, which decides the leave question: on
 * Transits, today's transits not in the journal; on Birth chart, birth details not saved (the chart
 * is drawn from them, so saving them keeps it); on Solar return, the return not in the journal, and
 * once it is (or there's none), the birth details as on Birth chart. Guests have nothing to save,
 * so nothing to ask.
 */
export function unsavedOnPage(
  view: ReadingsView,
  page: {
    /** A reading of today's transits the signed-in reader could save. */
    hasReading: boolean;
    readingSaved: boolean;
    signedIn: boolean;
    hasSubmittedData: boolean;
    /** Saved people loaded, so it's known whether the details are already saved. */
    peopleLoaded: boolean;
    linkedPersonId?: string;
    detailsSave?: DetailsSaveStatus;
    /** A solar return the signed-in reader could save, and whether it's in the journal. */
    hasReturn?: boolean;
    returnSaved?: boolean;
  }
): ReadingsView | null {
  if (view === "transits") return page.hasReading && !page.readingSaved ? "transits" : null;
  if (view === "solar-return" && page.hasReturn && !page.returnSaved) return "solar-return";
  return page.signedIn &&
    page.hasSubmittedData &&
    page.peopleLoaded &&
    !page.linkedPersonId &&
    page.detailsSave !== "saved"
    ? "chart"
    : null;
}

/** The question the leave dialog asks, fixed when it opens so it can't change under the reader. */
export function leaveQuestion(kind: ReadingsView | null): ReadingsView {
  return kind ?? "transits";
}

/**
 * The leave dialog's starting answers for unsaved details: "mine" only for details submitted as the
 * reader's own while theirs aren't saved yet, and the name typed in the form.
 */
export function leaveDetailsDefaults(people: Profile[], submittedForSelf: boolean, submittedName?: string) {
  const mineAllowed = offersMine(people);
  return { canBeMe: mineAllowed, defaultIsMe: mineAllowed && submittedForSelf, defaultName: submittedName };
}

/** Whether the leave dialog asks for a name: new details on Birth chart. A picked person is updated instead. */
export function leaveAsksName(kind: ReadingsView, submitted: Profile | null): boolean {
  return kind === "chart" && !submitted;
}

/**
 * What the leave dialog's Save stores: on Birth chart, an update of the picked person, or new details
 * as typed ("mine" only while allowed); on Transits, the reading (no details).
 */
export function leaveSaveChoice(
  kind: ReadingsView,
  submitted: Profile | null,
  answers: {
    isMe: boolean;
    canBeMe: boolean;
    name: string;
  }
): DetailsChoice | undefined {
  if (kind !== "chart") return undefined;
  if (submitted) return { isSelf: submitted.is_self, name: submitted.name };
  return { isSelf: answers.isMe && answers.canBeMe, name: answers.name };
}

/** The leave dialog's Save button: the reading, new details, or an update of the picked person. */
export function leaveSaveAction(
  kind: ReadingsView,
  submitted: Profile | null
): "saveReading" | "saveDetails" | "updateMine" | "updatePerson" {
  if (kind !== "chart") return "saveReading";
  if (!submitted) return "saveDetails";
  return submitted.is_self ? "updateMine" : "updatePerson";
}

/**
 * The error the leave dialog shows, if any: on Birth chart, how the details save went; on Transits,
 * whether the reading save failed.
 */
export function leaveError(
  kind: ReadingsView,
  detailsSave: DetailsSaveStatus | undefined,
  readingFailed: boolean,
  journalFull = false
) {
  if (kind === "chart") {
    return detailsSave === "failed"
      ? ("leaveChartFailed" as const)
      : detailsSave === "duplicate" || detailsSave === "selfExists" || detailsSave === "full"
        ? detailsSave
        : undefined;
  }
  if (!readingFailed) return undefined;
  return journalFull ? ("journalFull" as const) : ("saveFailed" as const);
}
