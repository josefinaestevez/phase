import { isPrivatePage, isSignInPath, signInHref } from "@/lib/private-pages";

/** Query parameters that only open the sign-in dialog; returning to them would reopen it. */
const DIALOG_PARAMS = ["auth_error", "recover"];

/**
 * Returns `next` only if it is a same-origin relative path, otherwise "/".
 * Parsing against a base catches tricks like "//evil.com", "/\evil.com"
 * or "/\t/evil.com" that a plain startsWith("/") check would let through.
 * The normalized path is checked too: dot segments can collapse "/.//evil.com"
 * into "//evil.com", which is protocol-relative if used as a relative URL.
 * Same as Veyra's src/lib/safe-redirect.ts.
 */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next?.startsWith("/")) return "/";

  const base = "http://localhost";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return "/";
  }
  if (url.origin !== base || url.pathname.startsWith("//")) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Where the sign-in page sends the reader once signed in: `next` if it is a same-origin path (see
 * safeRedirectPath), otherwise home. Never the sign-in page itself, which would loop.
 */
export function signInReturnPath(next: string | null | undefined): string {
  const safe = safeRedirectPath(next);
  return isSignInPath(safe) ? "/" : safe;
}

/**
 * Where the auth callback sends the reader when signing in failed or was cancelled. A private page, or the
 * sign-in page itself (its header window), goes back to the sign-in page with its return path, which shows the
 * error. Anywhere else goes home, where the sign-in window shows it. `next` must already be safe.
 */
export function authFailurePath(next: string): string {
  const url = new URL(next, "http://localhost");
  const signIn = isSignInPath(next)
    ? url
    : isPrivatePage(url.pathname)
      ? new URL(signInHref(`${url.pathname}${url.search}`), "http://localhost")
      : null;
  if (!signIn) return "/?auth_error=1";
  signIn.searchParams.set("auth_error", "1");
  return `${signIn.pathname}${signIn.search}`;
}

/** The page to come back to after signing in: path and query, without the sign-in dialog's own parameters. */
export function returnPath(location: { pathname: string; search: string }): string {
  const params = new URLSearchParams(location.search);
  for (const name of DIALOG_PARAMS) params.delete(name);
  const search = params.toString();
  return `${location.pathname}${search ? `?${search}` : ""}`;
}

/**
 * Google `redirectTo` and sign-up `emailRedirectTo`: the auth callback route, carrying
 * the page to return to as `next`. The path goes through safeRedirectPath here and
 * again in the callback, which never trusts the query string.
 */
export function authCallbackUrl(origin: string, returnTo: string | null): string {
  const next = safeRedirectPath(returnTo);
  const url = new URL("/auth/callback", origin);
  if (next !== "/") url.searchParams.set("next", next);
  return url.href;
}
