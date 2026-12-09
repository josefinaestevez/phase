"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setLeaveGuard } from "@/lib/leave-guard";
import { leaveQuestion, type ReadingsView } from "@/lib/readings/unsaved";

/**
 * Asks before anything replaces or leaves what the page shows and isn't saved: links, sign out,
 * reload or close, and actions run through `afterConfirm`. The caller renders the dialog while
 * `prompt` is set and answers it with `answer`.
 */
export function useLeaveGuard({
  unsavedKind,
  timeQuestion,
}: {
  /** What would be lost now (see unsavedOnPage). */
  unsavedKind: ReadingsView | null;
  /** Today's transits are unsaved, whichever page is shown (see addingTimeAsks). */
  timeQuestion: ReadingsView | null | undefined | false;
}) {
  const router = useRouter();
  const unsaved = unsavedKind !== null;
  // The question is fixed when the dialog opens, so its wording and Save can't change under the reader.
  const [prompt, setPrompt] = useState<{ resolve: (ok: boolean) => void; kind: ReadingsView; saveOnly: boolean }>();
  const askToLeave = (kind = leaveQuestion(unsavedKind), saveOnly = false) =>
    new Promise<boolean>((resolve) => setPrompt({ resolve, kind, saveOnly }));

  function answer(ok: boolean) {
    setPrompt(undefined);
    prompt?.resolve(ok);
  }

  // Set once the reader agrees to leave, so the browser doesn't ask a second time.
  const leaving = useRef(false);
  useEffect(() => {
    if (!unsaved) return;
    leaving.current = false;
    // Sign out (account menu) asks through this guard.
    const removeGuard = setLeaveGuard({
      ask: () => askToLeave().then((ok) => (leaving.current = ok)),
      abort: () => (leaving.current = false),
    });
    // Any link off this page, to the other readings page included.
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      // Stops the link navigating; its own click handlers (e.g. closing the menu) still run.
      event.preventDefault();
      void askToLeave().then((ok) => ok && router.push(url.pathname + url.search + url.hash));
    };
    // Reload, closing the tab or typing another address: the browser's own prompt.
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      removeGuard();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
    // askToLeave is recreated every render; it only reads unsavedKind, which is listed. Re-running on
    // each render would also reset `leaving` and bring back the browser's second prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsaved, unsavedKind, router]);

  // Saved meanwhile (e.g. a details save finishing in the background): nothing left to ask. A
  // question about today's transits stands while they're unsaved, even on Birth chart.
  if (prompt && !(prompt.kind === "transits" ? unsaved || timeQuestion : unsaved)) {
    setPrompt(undefined);
    prompt.resolve(true);
  }

  /** Runs `action` once the reader has saved or chosen to drop what's unsaved. */
  const afterConfirm = (action: () => void) => {
    if (!unsaved) return action();
    void askToLeave().then((ok) => ok && action());
  };

  return { prompt, answer, askToLeave, afterConfirm };
}
