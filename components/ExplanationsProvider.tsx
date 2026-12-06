"use client";

import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { sectionKey, type ExplainTarget, type Explanations } from "@/lib/explanations";
import type { Language } from "@/lib/language";
import { explanationResponseSchema } from "@/lib/schemas";

/** Same budget as SummaryCard: the server gives up on Gemini after 18 s, all retries included. */
const REQUEST_TIMEOUT_MS = 22_000;

type Status = "loading" | "failed";

export interface ExplanationsContextValue {
  /** Whether paragraphs can be asked for. False (a saved reading, or Gemini off) shows only `texts`. */
  live: boolean;
  texts: Explanations;
  /** Paragraphs loading or failed, by `${key}|${language}`. */
  status: Record<string, Status>;
  /** The key a section's paragraphs are kept under. */
  keyFor: (target: ExplainTarget) => string;
  /** Asks for a section's paragraph, unless it's loaded or already being asked for. */
  load: (target: ExplainTarget, language: Language, forSelf: boolean) => void;
}

export const ExplanationsContext = createContext<ExplanationsContextValue>({
  live: false,
  texts: {},
  status: {},
  keyFor: sectionKey,
  load: () => {},
});

/**
 * Loads and keeps the personalised "Explain this" paragraphs for the sections below it (#23): one
 * request per section and language, the first time the reader opens it (see ExplainSection). The
 * paragraphs live in the caller's state (`texts`, `onResolved`), so it can save them or keep them
 * across a language switch; a request still pending is never sent twice, React StrictMode included.
 */
export default function ExplanationsProvider({
  body,
  texts,
  onResolved,
  scope,
  children,
}: {
  /** The request's birth details (and chart settings); null for no requests. Keep it referentially stable. */
  body: object | null;
  texts: Explanations;
  onResolved?: (key: string, language: Language, text: string) => void;
  /** Prefixes the keys, e.g. with the chart settings their paragraphs were written for. */
  scope?: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<Record<string, Status>>({});
  // New details start over: nothing loading or failed for them yet.
  const [statusFor, setStatusFor] = useState(body);
  if (statusFor !== body) {
    setStatusFor(body);
    setStatus({});
  }
  const latest = useRef(body);
  useEffect(() => {
    latest.current = body;
  }, [body]);
  const pending = useRef<{ body: object | null; ids: Set<string> }>({ body: null, ids: new Set() });

  const keyFor = useCallback(
    (target: ExplainTarget) => (scope ? `${scope}|${sectionKey(target)}` : sectionKey(target)),
    [scope]
  );

  const load = useCallback(
    (target: ExplainTarget, language: Language, forSelf: boolean) => {
      if (!body) return;
      const key = keyFor(target);
      const id = `${key}|${language}`;
      if (texts[key]?.[language]) return;
      if (pending.current.body !== body) pending.current = { body, ids: new Set() };
      const { ids } = pending.current;
      if (ids.has(id)) return;
      ids.add(id);
      setStatus((all) => ({ ...all, [id]: "loading" }));

      const settle = (next?: Status) =>
        setStatus((all) => {
          const rest = { ...all };
          if (next) rest[id] = next;
          else delete rest[id];
          return rest;
        });
      fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, language, forSelf, section: target }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((value: unknown) => {
          // Answers for details no longer shown are dropped.
          if (latest.current !== body) return;
          onResolved?.(key, language, explanationResponseSchema.parse(value).paragraph);
          settle();
        })
        .catch(() => {
          if (latest.current === body) settle("failed");
        })
        .finally(() => ids.delete(id));
    },
    [body, keyFor, onResolved, texts]
  );

  const value = useMemo(
    () => ({ live: Boolean(body), texts, status, keyFor, load }),
    [body, texts, status, keyFor, load]
  );
  return <ExplanationsContext.Provider value={value}>{children}</ExplanationsContext.Provider>;
}
