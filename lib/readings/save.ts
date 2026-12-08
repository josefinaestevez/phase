import type { Profile } from "@/lib/profiles";
import { choosesMine, type KeepChoice } from "@/lib/readings/people";

/** What a details save writes: whether they're the reader's own, and under what name. */
export type DetailsChoice = { isSelf: boolean; name: string };

/** How saving the details on screen went. */
export type DetailsSaveStatus = "saving" | "saved" | "failed" | "duplicate" | "selfExists" | "full";

/**
 * The details to save alongside a calculation, if any. Only form submits by a signed-in reader
 * save: a picked person is updated when ticked; the reader's own new details ("Mine") always,
 * named "Me" when no name was typed; someone else's only when ticked and named.
 */
export function detailsToKeep({
  fromForm,
  signedIn,
  picked,
  choice,
  isMe,
  name,
  meName,
}: {
  fromForm: boolean;
  signedIn: boolean;
  picked: Profile | null;
  choice: KeepChoice;
  /** The form's "Mine" choice, from `choosesMine`. */
  isMe: boolean;
  /** The typed name, from `typedName`. */
  name?: string;
  /** The default name for the reader's own details, in their language. */
  meName: string;
}): DetailsChoice | null {
  if (!fromForm || !signedIn) return null;
  if (picked) return choice.keep ? { isSelf: picked.is_self, name: picked.name } : null;
  if (isMe) return { isSelf: true, name: name ?? meName };
  return choice.keep && name ? { isSelf: false, name } : null;
}

/**
 * What the form's keep fields show: whose details these are (the picked person's, otherwise the
 * "Mine" choice, offered only until the reader's own are saved), whether they're kept regardless
 * (the reader's own new details), and whether a name is required (someone else's, ticked to keep).
 */
export function keepFieldsState({
  picked,
  hasOwnDetails,
  choice,
  defaultIsMe,
}: {
  picked: Profile | null;
  hasOwnDetails: boolean;
  choice: KeepChoice;
  defaultIsMe: boolean;
}) {
  const isMe = picked ? picked.is_self : choosesMine(!hasOwnDetails, choice, defaultIsMe);
  const alwaysKept = !picked && isMe;
  return { isMe, alwaysKept, nameRequired: choice.keep && !alwaysKept };
}
