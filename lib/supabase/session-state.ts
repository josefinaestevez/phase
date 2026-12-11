import { isAuthSessionMissingError } from "@supabase/supabase-js";

/**
 * What a server-side `getUser()` says about the visitor: signed in, signed out, or unknown because Supabase Auth
 * couldn't answer (offline, 5xx, rate limited). Only "signedOut" may send a reader to sign in: an outage or a 429
 * must not bounce a signed-in reader between a private page and the sign-in page. Same as Veyra's
 * src/lib/supabase/session-state.ts.
 */
export type SessionState = "signedIn" | "signedOut" | "unknown";

// Statuses Supabase Auth gives a session that is missing, expired, revoked or malformed.
const NO_SESSION_STATUSES = new Set([400, 401, 403, 404]);

export function sessionState({ user, error }: { user: unknown; error: unknown }): SessionState {
  if (user) return "signedIn";
  if (!error || isAuthSessionMissingError(error)) return "signedOut";
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" && NO_SESSION_STATUSES.has(status) ? "signedOut" : "unknown";
}
