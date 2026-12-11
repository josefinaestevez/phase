/**
 * Pages only a signed-in reader can open. A signed-out visitor is sent to the sign-in page by proxy.ts and comes
 * back after signing in. Making a page private is one line here.
 *
 * Actions on public pages (saving a reading or birth details) are not listed: they keep the sign-in window, so
 * the visitor stays where they are. Same as Veyra's src/lib/private-pages.ts, except that Phase's private pages
 * and its sign-in page have one address for both languages (lib/localized-href.ts): the language comes from the
 * saved preference, so a redirect between them keeps it.
 */
export const PRIVATE_PAGES = ["/journal", "/my-data"] as const;

/** The sign-in page, for visitors of private pages. */
export const SIGN_IN_PATH = "/sign-in";

/** Query parameter of the sign-in page that carries the page to return to. */
export const NEXT_PARAM = "next";

/** Whether `pathname` (no query) is a private page or below one. */
export function isPrivatePage(pathname: string): boolean {
  return PRIVATE_PAGES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** The sign-in page, set to return to `returnTo` (a path with any query). */
export function signInHref(returnTo: string): string {
  return `${SIGN_IN_PATH}?${new URLSearchParams({ [NEXT_PARAM]: returnTo })}`;
}

/** Whether a path (query allowed) is the sign-in page. */
export function isSignInPath(path: string): boolean {
  return new URL(path, "http://localhost").pathname === SIGN_IN_PATH;
}
