"use client";

import { useEffect, useRef } from "react";
import { forgetReadingEntry, markReadingEntry, rememberReading } from "@/lib/reading-history";

/**
 * Keeps an in-memory copy of unsaved results for the current history entry, so Back and Forward
 * restore them. Kept while the view is mounted: the router can unmount it before a popstate
 * listener sees Back/Forward. A fresh link navigation gets a different history entry.
 */
export function useReadingDraft(draft: Parameters<typeof rememberReading>[1] | null) {
  const stored = useRef<string>(undefined);
  const discarded = useRef<string>(undefined);

  useEffect(() => {
    if (!draft) {
      if (stored.current) forgetReadingEntry(stored.current);
      stored.current = undefined;
      return;
    }
    const key = markReadingEntry();
    if (key === discarded.current) return;
    stored.current = key;
    rememberReading(key, draft);
  }, [draft]);

  return {
    /** The reader chose to leave: don't bring this entry's results back. */
    discard() {
      if (!stored.current) return;
      discarded.current = stored.current;
      forgetReadingEntry(stored.current);
    },
    /** New results may be kept again, on this entry too. */
    resume() {
      discarded.current = undefined;
    },
  };
}
