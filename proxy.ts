import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS } from "@/lib/language";
import { routeLanguage, type LanguageRoute } from "@/lib/language-routing";
import { LANGUAGE_HEADER } from "@/lib/localized-href";
import { isPrivatePage, NEXT_PARAM, SIGN_IN_PATH, signInHref } from "@/lib/private-pages";
import { signInReturnPath } from "@/lib/safe-redirect";
import { contentSecurityPolicy, createNonce } from "@/lib/security-headers";
import { supabaseConfig } from "@/lib/supabase/config";
import { authCookieOptions } from "@/lib/supabase/cookie-options";
import { sessionState, type SessionState } from "@/lib/supabase/session-state";

/**
 * `next dev --hostname 127.0.0.1` (the browser tests) sees its own rewrites as going to another host
 * (`localhost`), so it fetches them over HTTP and the rewritten request comes through this proxy again. This
 * token, known only to this server, lets that second pass keep the language the first one set.
 */
const REWRITE_HEADER = "x-phase-rewrite";
const REWRITE_TOKEN = crypto.randomUUID();

const FILE_ADDRESS = /\.[a-zA-Z0-9]+$/;

/**
 * Three jobs:
 * - Spanish addresses: `/es/chart` is served by the `/chart` route, told its language through a request header,
 *   so one set of pages serves both languages. Also sends old `?lang=` links, and visitors who prefer Spanish,
 *   to the Spanish address (lib/language-routing.ts).
 * - Pages get a Content-Security-Policy with a fresh nonce (#162). Next.js reads the policy from the request
 *   headers and puts the nonce on its scripts and styles, so it is set on the request as well as on the response.
 * - Private pages (lib/private-pages.ts) send signed-out visitors to the sign-in page, with the page they asked
 *   for in `next`, and the sign-in page sends a signed-in visitor on to `next`. Only these pages ask Supabase
 *   about the session; the rest of the app skips the round trip.
 */
export async function proxy(request: NextRequest) {
  // The second pass of a rewrite keeps the request headers of the first, the policy and its nonce included.
  if (request.headers.get(REWRITE_HEADER) === REWRITE_TOKEN) return NextResponse.next();

  // An address that looks like a file (`/foo.php`) is no page of the app: leave its language alone, but its 404
  // page still gets the policy.
  const route: LanguageRoute = FILE_ADDRESS.test(request.nextUrl.pathname)
    ? { type: "next", language: null }
    : routeLanguage({
        pathname: request.nextUrl.pathname,
        search: request.nextUrl.search,
        method: request.method,
        cookie: request.cookies.get(LANGUAGE_COOKIE)?.value,
        acceptLanguage: request.headers.get("accept-language"),
      });

  if (route.type === "redirect") {
    const response = NextResponse.redirect(new URL(route.location, request.url), route.status);
    // The preference redirect depends on these; a cache must not hand it to everyone.
    if (route.status === 307) response.headers.set("Vary", "Cookie, Accept-Language");
    if (route.save) response.cookies.set(LANGUAGE_COOKIE, route.save, LANGUAGE_COOKIE_OPTIONS);
    return response;
  }

  const csp = contentSecurityPolicy({
    nonce: createNonce(),
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    isDev: process.env.NODE_ENV === "development",
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  });

  // Never trust a language header sent by the browser: only this proxy sets it.
  const headers = new Headers(request.headers);
  headers.delete(LANGUAGE_HEADER);
  headers.set("Content-Security-Policy", csp);
  if (route.type === "next") {
    if (route.language) headers.set(LANGUAGE_HEADER, route.language);
    const session = checksSession(request) ? await readSession(request) : null;
    const redirect = session && sessionRedirect(request, session.state);
    // The page renders with the refreshed session too, so nothing on the server reuses a rotated refresh token.
    if (session?.cookies.length) {
      for (const { name, value } of session.cookies) request.cookies.set(name, value);
      headers.set("cookie", request.headers.get("cookie") ?? "");
    }
    const response = redirect
      ? NextResponse.redirect(new URL(redirect, request.url), 307)
      : NextResponse.next({ request: { headers } });
    if (session) {
      // Any cookies the session refresh set or cleared go along, redirect or not.
      for (const cookie of session.cookies) response.cookies.set(cookie);
      for (const [name, value] of Object.entries(session.headers)) response.headers.set(name, value);
      // The answer depends on the session cookie: never cache it.
      response.headers.set("Cache-Control", "private, no-store");
    }
    if (!redirect) response.headers.set("Content-Security-Policy", csp);
    return response;
  }
  headers.set(LANGUAGE_HEADER, route.language);
  headers.set(REWRITE_HEADER, REWRITE_TOKEN);
  const url = request.nextUrl.clone();
  url.pathname = route.path;
  const response = NextResponse.rewrite(url, { request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  if (route.save) response.cookies.set(LANGUAGE_COOKIE, route.save, LANGUAGE_COOKIE_OPTIONS);
  return response;
}

/** Page loads of the private pages and the sign-in page; server actions and other methods are left alone. */
function checksSession(request: NextRequest): boolean {
  const pathname = decodedPath(request);
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  return supabaseConfig !== null && (isPrivatePage(pathname) || pathname === SIGN_IN_PATH);
}

const AUTH_DEADLINE_MS = 2500;

/** The path as the router matches it: `/journa%6C` is `/journal`. */
function decodedPath(request: NextRequest): string {
  try {
    return decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return request.nextUrl.pathname;
  }
}

type SessionCookie = { name: string; value: string } & Record<string, unknown>;

/**
 * Asks Supabase Auth about the session cookie, refreshing it if it expired. "unknown" when Auth can't answer
 * (see sessionState): the page then decides, so a signed-in reader isn't sent to sign in during an outage.
 */
async function readSession(request: NextRequest) {
  const cookies: SessionCookie[] = [];
  let cacheHeaders: Record<string, string> = {};
  const supabase = createServerClient(supabaseConfig!.url, supabaseConfig!.publishableKey, {
    cookieOptions: authCookieOptions(request.nextUrl),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        for (const { name, value, options } of toSet) cookies.push({ ...options, name, value });
        cacheHeaders = headers;
      },
    },
  });
  let state: SessionState;
  try {
    // A stalled Auth must not stall the page: past the deadline, the page decides.
    const answer = await Promise.race([
      supabase.auth.getUser(),
      new Promise<null>((resolve) => setTimeout(resolve, AUTH_DEADLINE_MS, null)),
    ]);
    state = answer ? sessionState({ user: answer.data.user, error: answer.error }) : "unknown";
  } catch {
    state = "unknown";
  }
  return { state, cookies, headers: cacheHeaders };
}

/**
 * Signed out on a private page: the sign-in page, returning to the page asked for, query included. Signed in on
 * the sign-in page: on to its `next`, which is checked again (signInReturnPath), since anyone can write a link
 * to it. Otherwise null.
 */
function sessionRedirect(request: NextRequest, state: SessionState): string | null {
  const { search, searchParams } = request.nextUrl;
  const pathname = decodedPath(request);
  if (state === "signedOut" && isPrivatePage(pathname)) return signInHref(`${pathname}${search}`);
  if (state === "signedIn" && pathname === SIGN_IN_PATH) return signInReturnPath(searchParams.get(NEXT_PARAM));
  return null;
}

export const config = {
  // Pages and server actions, for the language and the CSP. Not API routes, build output, or the files the app
  // serves (robots.txt, the sitemap, the manifest and the icons), which run no scripts; any other address that
  // looks like a file still comes here, so its 404 page gets the policy.
  matcher: ["/((?!api/|_next/static|_next/image|.*\\.(?:png|svg|ico|txt|xml|webmanifest)$).*)"],
};
