import type { Metadata } from "next";
import type { Language } from "@/lib/language";
import { languageAlternates, localizedHref } from "@/lib/localized-href";
import { getRequestLanguage } from "@/lib/request-language";
import { pageCopy } from "@/lib/page-copy";

export function socialMetadata(language: Language, title: string, imageUrl?: string): Metadata {
  const description = pageCopy[language].siteDescription;
  // The site-wide image only shows the name; a page's own image also shows its title.
  const image = { url: imageUrl ?? "/opengraph-image", width: 1200, height: 630, alt: imageUrl ? title : "Phase" };

  return {
    description,
    openGraph: {
      type: "website",
      locale: language === "es" ? "es_ES" : "en_US",
      siteName: "Phase",
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * `canonical` is the page's own path (in English), for public pages: it gives the page its address in the language
 * shown and `hreflang` links to both languages. `image` replaces the site-wide share image.
 */
export function pageMetadata(
  titleFor: (language: Language) => string,
  privatePage = false,
  { canonical, image }: { canonical?: string; image?: string } = {}
) {
  return async (): Promise<Metadata> => {
    const { language } = await getRequestLanguage();
    const title = `${titleFor(language)} · Phase`;
    return {
      title,
      ...socialMetadata(language, title, image && localizedHref(image, language)),
      ...(canonical ? { alternates: languageAlternates(canonical, language) } : {}),
      ...(privatePage ? { robots: { index: false, follow: false } } : {}),
    };
  };
}
