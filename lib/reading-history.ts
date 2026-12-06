import type { BirthData, ChartSettings, TransitResult } from "@/types";
import type { Explanations } from "./explanations";
import type { ReadingSaveAttempt } from "./journal";
import type { Language } from "./language";
import type { SummaryResponse } from "./schemas";
import type { Profile } from "./profiles";
import { randomUuid } from "./uuid";

export type DaySummaries = Partial<Record<Language, SummaryResponse>>;

type ReadingDraft = {
  owner: string;
  birthData: BirthData;
  name?: string;
  forSelf: boolean;
  submittedProfile: Profile | null;
  resultProfile?: string;
  chartSettings: ChartSettings;
  /** Day summaries the reader asked for, per language, and the "Explain this" paragraphs loaded. */
  transits?: {
    result: TransitResult;
    summaries: DaySummaries;
    explanations: Explanations;
    saveAttempt: ReadingSaveAttempt;
  };
};

const HISTORY_KEY = "phaseReadingEntry";
const MAX_DRAFTS = 10;
const drafts = new Map<string, ReadingDraft>();

function entryKey(): string | undefined {
  const key: unknown = window.history.state?.[HISTORY_KEY];
  return typeof key === "string" ? key : undefined;
}

/** Mark the current entry without changing its URL or Next.js router state. */
export function markReadingEntry(): string {
  const existing = entryKey();
  if (existing) return existing;
  const key = randomUuid();
  window.history.replaceState({ ...window.history.state, [HISTORY_KEY]: key }, "");
  return key;
}

/** Only the opaque key goes into history. Birth details stay in this document's memory. */
export function rememberReading(key: string, draft: ReadingDraft) {
  drafts.delete(key);
  if (drafts.size >= MAX_DRAFTS) {
    const oldest = drafts.keys().next();
    if (!oldest.done) drafts.delete(oldest.value);
  }
  drafts.set(key, draft);
}

export function readRememberedReading(owner: string) {
  const key = entryKey();
  const draft = key ? drafts.get(key) : undefined;
  return draft?.owner === owner ? draft : undefined;
}

export function forgetReadingEntry(key: string) {
  drafts.delete(key);
}

export function clearRememberedReadings() {
  drafts.clear();
}
