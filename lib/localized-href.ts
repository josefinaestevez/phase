/**
 * Language in the address: English pages have no prefix (`/chart`), Spanish ones live under `/es` (`/es/chart`).
 * Only the public pages have a Spanish address; the signed-in and private pages keep one address and pick the
 * language from the saved preference (lib/request-language.ts).
 */
import type { Language } from "@/lib/language";

/** The public, indexable pages: in the sitemap, with a canonical URL and an `/es` twin. */
export const PUBLIC_PATHS = ["/", "/transits", "/chart", "/solar-return", "/synastry", "/glossary"] as const;

/** Set by proxy.ts from the address, so pages render in the language their URL names. */
export const LANGUAGE_HEADER = "x-phase-language";

const PREFIX = "/es";

/** Whether a path (no query or hash) has a Spanish address: a public page or its share image. */
export function isLocalizedPath(path: string): boolean {
  return PUBLIC_PATHS.some((page) => path === page || path === `${page === "/" ? "" : page}/opengraph-image`);
}

/** Splits `/es/chart` into Spanish and `/chart`; an address without the prefix has no language. */
export function splitLanguage(pathname: string): { language: Language | null; path: string } {
  if (pathname === PREFIX || pathname === `${PREFIX}/`) return { language: "es", path: "/" };
  if (pathname.startsWith(`${PREFIX}/`)) return { language: "es", path: pathname.slice(PREFIX.length) };
  return { language: null, path: pathname };
}

/** The path a page is at, whatever language its address is in: `/es/chart` and `/chart` both give `/chart`. */
export function pathWithoutLanguage(pathname: string): string {
  return splitLanguage(pathname).path;
}

/**
 * The address of `href` (a path, with any query and hash) in `language`: `/es` in front of public pages in
 * Spanish. Other paths, and other sites, are returned unchanged.
 */
export function localizedHref(href: string, language: Language): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const end = href.search(/[?#]/);
  const path = end === -1 ? href : href.slice(0, end);
  const rest = end === -1 ? "" : href.slice(end);
  const bare = pathWithoutLanguage(path);
  if (!isLocalizedPath(bare)) return href;
  if (language === "en") return `${bare}${rest}`;
  return `${bare === "/" ? PREFIX : `${PREFIX}${bare}`}${rest}`;
}

/**
 * A public page's canonical address in `language`, and its `hreflang` alternates: both languages, and English
 * as the default for everyone else. Paths are relative; metadata resolves them against `metadataBase`.
 */
export function languageAlternates(path: string, language: Language) {
  return {
    canonical: localizedHref(path, language),
    languages: {
      en: localizedHref(path, "en"),
      es: localizedHref(path, "es"),
      "x-default": localizedHref(path, "en"),
    },
  };
}
