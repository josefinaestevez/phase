"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import SummaryCard, { Summary, type SummaryCopy } from "@/components/SummaryCard";
import { usePersonLanguage } from "@/components/ForSelf";
import type { Language } from "@/lib/language";
import type { SummaryResponse } from "@/lib/schemas";
import type { BirthData } from "@/types";

/** The summary's copy plus its button and the failure that replaces it. */
export interface SummaryOnRequestCopy extends SummaryCopy {
  button: string;
  unavailable: string;
}

interface SummaryOnRequestProps {
  birthData: BirthData;
  /** Request body, when it carries more than the birth data; keep it referentially stable. */
  body?: object;
  endpoint?: string;
  copy: SummaryOnRequestCopy;
  /** A summary this reading already has in the current language: shown as is, without asking again. */
  shown?: SummaryResponse;
  onResolved?: (data: SummaryResponse, language: Language) => void;
  onUnavailable?: () => void;
}

type RequestState = "idle" | "requested" | "failed";

/**
 * A plain-words summary the reader asks for (#23): a button, never a request on page load. Switching
 * language starts over with the button (or `shown`, if there's one in that language), so a summary is
 * only generated after a press.
 */
export default function SummaryOnRequest(props: SummaryOnRequestProps) {
  const { language } = usePersonLanguage();
  return <LocalizedSummaryOnRequest key={language} {...props} />;
}

/**
 * Pressing the button replaces it with the loading card, so focus moves to the container while it
 * loads; a failure is announced and focus moves to its "Try again" button.
 */
function LocalizedSummaryOnRequest({
  birthData,
  body,
  endpoint,
  copy,
  shown,
  onResolved,
  onUnavailable,
}: SummaryOnRequestProps) {
  const [state, setState] = useState<RequestState>("idle");
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const {
    t: { chart: t, summary },
  } = usePersonLanguage();

  useEffect(() => {
    if (state === "requested") container.current?.focus();
    if (state === "failed") retryButton.current?.focus();
  }, [state]);

  if (state === "idle" && shown) return <Summary summary={shown} copy={copy} />;

  return (
    <div ref={container} tabIndex={-1} className="focus:outline-none">
      {state === "idle" && (
        <div className="mb-6 text-center">
          <Button variant="ghost" size="sm" shape="pill" className="min-h-11" onClick={() => setState("requested")}>
            {copy.button}
          </Button>
          <p className="mt-2 font-sans text-xs text-arcana-muted">{summary.requestNote}</p>
        </div>
      )}
      {state === "requested" && (
        <SummaryCard
          key={attempt}
          birthData={birthData}
          body={body}
          endpoint={endpoint}
          copy={copy}
          onResolved={onResolved}
          onUnavailable={() => {
            setState("failed");
            onUnavailable?.();
          }}
        />
      )}
      <div role="status" aria-live="polite">
        {state === "failed" && (
          <Card className="mb-6 text-center">
            <p className="mb-4 font-sans text-sm text-arcana-mist">{copy.unavailable}</p>
            <Button
              variant="ghost"
              size="sm"
              shape="pill"
              className="min-h-11"
              ref={retryButton}
              onClick={() => {
                setAttempt((n) => n + 1);
                setState("requested");
              }}
            >
              {t.retry}
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}
