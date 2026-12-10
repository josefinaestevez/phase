import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS } from "@/lib/language";
import { routeLanguage, type LanguageRoute } from "@/lib/language-routing";
import { LANGUAGE_HEADER } from "@/lib/localized-href";
import { contentSecurityPolicy, createNonce } from "@/lib/security-headers";

/**
 * `next dev --hostname 127.0.0.1` (the browser tests) sees its own rewrites as going to another host
 * (`localhost`), so it fetches them over HTTP and the rewritten request comes through this proxy again. This
 * token, known only to this server, lets that second pass keep the language the first one set.
 */
const REWRITE_HEADER = "x-phase-rewrite";
const REWRITE_TOKEN = crypto.randomUUID();

const FILE_ADDRESS = /\.[a-zA-Z0-9]+$/;

/**
 * Two jobs:
 * - Spanish addresses: `/es/chart` is served by the `/chart` route, told its language through a request header,
 *   so one set of pages serves both languages. Also sends old `?lang=` links, and visitors who prefer Spanish,
 *   to the Spanish address (lib/language-routing.ts).
 * - Pages get a Content-Security-Policy with a fresh nonce (#162). Next.js reads the policy from the request
 *   headers and puts the nonce on its scripts and styles, so it is set on the request as well as on the response.
 */
export function proxy(request: NextRequest) {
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
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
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

export const config = {
  // Pages and server actions, for the language and the CSP. Not API routes, build output, or the files the app
  // serves (robots.txt, the sitemap, the manifest and the icons), which run no scripts; any other address that
  // looks like a file still comes here, so its 404 page gets the policy.
  matcher: ["/((?!api/|_next/static|_next/image|.*\\.(?:png|svg|ico|txt|xml|webmanifest)$).*)"],
};
