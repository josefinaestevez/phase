import { isAuthSessionMissingError } from "@supabase/supabase-js";

/**
 * What a server-side `getUser()` says about the visitor: signed in, signed out, or unknown because Supabase Auth
 * couldn't answer (offline, 5xx, rate limited). Only "signedOut" may send a reader to sign in: an outage or a 429
 * must not bounce a signed-in reader between a private page and the sign-in page. Same as Veyra's
 * src/lib/supabase/session-state.ts.
 *
 * A session whose email isn't confirmed counts as signed out (#189). With "Confirm email" on, Supabase gives such
 * an account no session at all; this is a backstop should it ever give one. It doesn't replace the setting: with
 * "Confirm email" off, Supabase marks new accounts confirmed at sign-up.
 */
export type SessionState = "signedIn" | "signedOut" | "unknown";

// Statuses Supabase Auth gives a session that is missing, expired, revoked or malformed.
const NO_SESSION_STATUSES = new Set([400, 401, 403, 404]);

export function sessionState({ user, error }: { user: unknown; error: unknown }): SessionState {
  if (user) return isConfirmed(user) ? "signedIn" : "signedOut";
  if (!error || isAuthSessionMissingError(error)) return "signedOut";
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" && NO_SESSION_STATUSES.has(status) ? "signedOut" : "unknown";
}

/** Whether the account's email is confirmed. Google sign-in confirms it; an email account, the link Supabase sends. */
export function isConfirmed(user: unknown): boolean {
  if (typeof user !== "object" || user === null) return false;
  return Boolean((user as { email_confirmed_at?: unknown }).email_confirmed_at);
}

/** The user if their email is confirmed, else null: an unconfirmed account is signed out. */
export function confirmedUser<T>(user: T | null | undefined): T | null {
  return user && isConfirmed(user) ? user : null;
}

/** Whether Supabase refused a password sign-in because the account's email isn't confirmed yet. */
export function isEmailNotConfirmed(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "email_not_confirmed";
}
