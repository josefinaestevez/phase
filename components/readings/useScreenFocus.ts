"use client";

import { useEffect, useRef } from "react";

type Target = "results" | "transits" | "form";

/**
 * Moves focus to what replaced the control the reader used, when that control disappears (the
 * submit button, Change details, Try again): the results (or the error) after a submit or retry,
 * the form after Change details. Never taken from a control that still has it.
 */
export function useScreenFocus({
  showResults,
  showError,
  showForm,
}: {
  showResults: boolean;
  showError: boolean;
  /** The form is on screen and not still checking the details. */
  showForm: boolean;
}) {
  const results = useRef<HTMLHeadingElement>(null);
  const error = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLHeadingElement>(null);
  const transits = useRef<HTMLDivElement>(null);
  const pending = useRef<Target | null>(null);

  useEffect(() => {
    const target = pending.current;
    if (!target) return;
    const element =
      target === "transits"
        ? showResults
          ? transits.current
          : null
        : showResults
          ? results.current
          : showError
            ? error.current
            : showForm
              ? form.current
              : null;
    if (!element) return;
    pending.current = null;
    // Lost: on the body, or on a control that was removed or hidden in this same commit (the
    // submit button inside the form that just gave way to the results).
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected || active.getClientRects().length === 0;
    if (lost) element.focus();
  });

  return {
    refs: { results, error, form, transits },
    /** Focus this once it shows; null drops a move still waiting. */
    move(target: Target | null) {
      pending.current = target;
    },
  };
}
