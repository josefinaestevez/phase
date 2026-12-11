import { confirmLeave, leaveFailed } from "@/lib/leave-guard";
import { createAuthBrowserClient } from "@/lib/supabase/browser";

/**
 * Signs out and reloads the home page. Asks first if there's unsaved work on screen; `onStart` runs
 * once the reader agrees, and `onFailed` if they're still signed in.
 */
let signingOut = false;

/** Whether this tab is signing out, and about to load the home page. */
export function isSigningOut() {
  return signingOut;
}

export async function signOutAndReload({ onStart, onFailed }: { onStart: () => void; onFailed: () => void }) {
  const client = createAuthBrowserClient();
  if (!client || !(await confirmLeave())) return;
  onStart();
  signingOut = true;
  try {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;
    // A full page load on purpose, so nothing calculated while signed in stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  } catch {
    signingOut = false;
    // Still here: the unsaved reading keeps its protection.
    leaveFailed();
    onFailed();
  }
}
