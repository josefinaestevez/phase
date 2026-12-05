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
