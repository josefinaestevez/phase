import { NextResponse, type NextRequest } from "next/server";
import { LANGUAGE_COOKIE, LANGUAGE_COOKIE_OPTIONS } from "@/lib/language";
import { routeLanguage } from "@/lib/language-routing";
import { LANGUAGE_HEADER } from "@/lib/localized-href";

/**
 * `next dev --hostname 127.0.0.1` (the browser tests) sees its own rewrites as going to another host
 * (`localhost`), so it fetches them over HTTP and the rewritten request comes through this proxy again. This
 * token, known only to this server, lets that second pass keep the language the first one set.
 */
const REWRITE_HEADER = "x-phase-rewrite";
const REWRITE_TOKEN = crypto.randomUUID();

/**
 * Spanish addresses: `/es/chart` is served by the `/chart` route, told its language through a request header,
 * so one set of pages serves both languages. Also sends old `?lang=` links, and visitors who prefer Spanish,
 * to the Spanish address (lib/language-routing.ts).
 */
export function proxy(request: NextRequest) {
  if (request.headers.get(REWRITE_HEADER) === REWRITE_TOKEN) return NextResponse.next();

  const route = routeLanguage({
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

  // Never trust a language header sent by the browser: only this proxy sets it.
  const headers = new Headers(request.headers);
  headers.delete(LANGUAGE_HEADER);
  if (route.type === "next") {
    if (route.language) headers.set(LANGUAGE_HEADER, route.language);
    return NextResponse.next({ request: { headers } });
  }
  headers.set(LANGUAGE_HEADER, route.language);
  headers.set(REWRITE_HEADER, REWRITE_TOKEN);
  const url = request.nextUrl.clone();
  url.pathname = route.path;
  const response = NextResponse.rewrite(url, { request: { headers } });
  if (route.save) response.cookies.set(LANGUAGE_COOKIE, route.save, LANGUAGE_COOKIE_OPTIONS);
  return response;
}

export const config = {
  // Pages and server actions; not API routes, build output or files such as robots.txt and the icons.
  matcher: ["/((?!api/|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
