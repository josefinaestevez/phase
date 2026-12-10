/**
 * What proxy.ts does with a request, decided from its address, method and language preferences. Kept free of
 * Next.js so it can be tested on its own.
 */
import { acceptedLanguage, isLanguage, type Language } from "@/lib/language";
import { isLocalizedPath, localizedHref, PUBLIC_PATHS, splitLanguage } from "@/lib/localized-href";

export type LanguageRoute =
  /** Serve the request; `language` is the page's language when its address sets one. */
  | { type: "next"; language: Language | null }
  /** Serve `path` (without the `/es` prefix) in `language`. */
  | { type: "rewrite"; path: string; language: Language; save?: Language }
  | { type: "redirect"; location: string; status: 307 | 308; save?: Language };
// `save`: the language to store as the visitor's preference (the language cookie), when it changes. Reading a
// page at a Spanish address, or following a `?lang=` link, is a choice of language: saving it keeps the pages
// with one address (journal, feedback, the 404, …) and redirects to `/` in that language too.

export interface LanguageRequest {
  pathname: string;
  /** The query string, with its `?`, or "". */
  search: string;
  method: string;
  /** The saved preference (the language cookie), if any. */
  cookie?: string;
  acceptLanguage?: string | null;
}

const isPage = (path: string) => (PUBLIC_PATHS as readonly string[]).includes(path);

export function routeLanguage({ pathname, search, method, cookie, acceptLanguage }: LanguageRequest): LanguageRoute {
  const { language: prefixed, path } = splitLanguage(pathname);
  const params = new URLSearchParams(search);
  const reading = method === "GET" || method === "HEAD";

  // `?lang=es` or `?lang=en` on a public page: moved for good to the page's own address in that language.
  const asked = params.get("lang");
  if (reading && isPage(path) && isLanguage(asked)) {
    params.delete("lang");
    const query = params.toString();
    const location = localizedHref(path + (query ? `?${query}` : ""), asked);
    return { type: "redirect", location, status: 308, ...(cookie !== asked && { save: asked }) };
  }

  if (prefixed) {
    if (isLocalizedPath(path)) {
      return { type: "rewrite", path, language: prefixed, ...(reading && cookie !== prefixed && { save: prefixed }) };
    }
    // Pages with one address for both languages (journal, account, …): the address without the prefix.
    return { type: "redirect", location: path + search, status: 307 };
  }

  if (!isLocalizedPath(path)) return { type: "next", language: null };
  // A visitor who chose Spanish, or whose browser asks for it, gets the Spanish address. Crawlers send neither
  // (Googlebot sends no Accept-Language), so they see English here and find Spanish through hreflang.
  if (reading && isPage(path)) {
    const preferred = isLanguage(cookie) ? cookie : acceptedLanguage(acceptLanguage);
    if (preferred === "es") return { type: "redirect", location: localizedHref(path, "es") + search, status: 307 };
  }
  return { type: "next", language: "en" };
}
