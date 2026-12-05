/**
 * Lets a page with unsaved work ask before the reader leaves it. The readings page registers a
 * guard while it shows a reading that isn't saved; the account menu asks it before signing out.
 */
type Guard = { ask: () => Promise<boolean>; abort?: () => void };

let guard: Guard | null = null;

/** Registers `next` as the guard; returns a function that removes it. */
export function setLeaveGuard(next: Guard): () => void {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

/** Tells the guard that leaving was agreed but didn't happen (e.g. sign-out failed). */
export function leaveFailed(): void {
  guard?.abort?.();
}

/** Resolves true if leaving is fine (no guard, or the reader chose to continue). */
export function confirmLeave(): Promise<boolean> {
  return guard ? guard.ask() : Promise.resolve(true);
}
