import type { MetadataRoute } from "next";
import { localizedHref, PUBLIC_PATHS } from "@/lib/localized-href";
import { siteUrl } from "@/lib/site-url";

/** Each public page in both languages, each entry naming the other language's address (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string) => new URL(path, siteUrl()).href;
  return PUBLIC_PATHS.flatMap((path) => {
    const languages = { en: url(path), es: url(localizedHref(path, "es")), "x-default": url(path) };
    return [
      { url: languages.en, alternates: { languages } },
      { url: languages.es, alternates: { languages } },
    ];
  });
}
