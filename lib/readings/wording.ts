import type { Profile } from "@/lib/profiles";

/**
 * Whether details being entered (or just submitted) are the reader's own, for "your"/"my" wording
 * rather than neutral: always for a guest; otherwise the picked person's, or the form's "Mine" choice.
 */
export function detailsForSelf(signedIn: boolean, picked: Profile | null, keepIsMe: boolean): boolean {
  return !signedIn || (picked ? picked.is_self : keepIsMe);
}

/**
 * Whether the results on screen are the reader's own: the linked saved person's, if any, otherwise
 * how the details were submitted.
 */
export function ownResults(signedIn: boolean, linked: Profile | undefined, submittedForSelf: boolean): boolean {
  return !signedIn || (linked ? linked.is_self : submittedForSelf);
}
