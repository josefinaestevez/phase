import type { Metadata } from "next";
import type { Language } from "./language";
import { getRequestLanguage } from "./request-language";
import { pageCopy } from "./page-copy";

export function socialMetadata(language: Language, title: string): Metadata {
  const description = pageCopy[language].siteDescription;
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "Phase" };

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

export function pageMetadata(titleFor: (language: Language) => string, privatePage = false) {
  return async (): Promise<Metadata> => {
    const { language } = await getRequestLanguage();
    const title = `${titleFor(language)} · Phase`;
    return {
      title,
      ...socialMetadata(language, title),
      ...(privatePage ? { robots: { index: false, follow: false } } : {}),
    };
  };
}
