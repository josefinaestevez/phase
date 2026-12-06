"use client";

import { useContext, useEffect, useState, type ComponentProps } from "react";
import { Button } from "@josefinaestevez/ui";
import ExplainThis from "@/components/ExplainThis";
import { ExplanationsContext } from "@/components/ExplanationsProvider";
import { ForSelfContext } from "@/components/ForSelf";
import { useLanguage } from "@/components/LanguageProvider";
import { explainCopy } from "@/lib/explain-copy";
import { shownExplanation, type ExplainTarget } from "@/lib/explanations";

/**
 * "Explain this" with its personalised paragraph (#23, part 2): the static text shows at once, and
 * the paragraph for this person loads the first time the reader opens the section (in each
 * language), through the nearest ExplanationsProvider. Without a live provider (a saved reading, or
 * Gemini off), only a paragraph saved earlier is shown.
 */
export default function ExplainSection({
  target,
  ...props
}: Omit<ComponentProps<typeof ExplainThis>, "onToggle" | "children"> & {
  target: ExplainTarget;
}) {
  const [open, setOpen] = useState(false);
  return (
    <ExplainThis {...props} onToggle={setOpen}>
      <PersonalExplanation target={target} open={open} />
    </ExplainThis>
  );
}

function PersonalExplanation({ target, open }: { target: ExplainTarget; open: boolean }) {
  const { live, texts, status: statuses, keyFor, load } = useContext(ExplanationsContext);
  const { language, t } = useLanguage();
  const forSelf = useContext(ForSelfContext);
  const copy = explainCopy[language].personal;
  const key = keyFor(target);
  // A saved reading can't ask again, so it falls back to a paragraph saved in the other language.
  const shown = shownExplanation(texts, key, language, !live);
  const status = statuses[`${key}|${language}`];

  // Open, live and nothing loaded or tried yet in this language: ask once. A failure waits for Try again.
  const wanted = open && live && !shown && !status;
  useEffect(() => {
    if (wanted) load(target, language, forSelf);
  }, [wanted, load, target, language, forSelf]);

  if (!live && !shown) return null;
  // The live region stays mounted so screen readers announce the paragraph when it arrives.
  return (
    <div aria-live="polite" aria-busy={status === "loading"} className="space-y-2">
      {shown ? (
        <>
          <p>
            <span className="font-medium text-arcana-parchment/80">{copy.label(forSelf)}. </span>
            <span lang={shown.language}>{shown.text}</span>
          </p>
          <p className="text-arcana-muted">{copy.note}</p>
        </>
      ) : status === "loading" ? (
        <div>
          <p className="mb-2 text-arcana-muted">{copy.loading}</p>
          <div className="space-y-1.5 motion-safe:animate-pulse" aria-hidden>
            <div className="h-2.5 w-full rounded bg-arcana-mist/10" />
            <div className="h-2.5 w-5/6 rounded bg-arcana-mist/10" />
          </div>
        </div>
      ) : status === "failed" ? (
        <div>
          <p className="mb-1">{copy.unavailable}</p>
          <Button
            variant="ghost"
            size="sm"
            shape="pill"
            className="min-h-11"
            onClick={() => load(target, language, forSelf)}
          >
            {t.chart.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
