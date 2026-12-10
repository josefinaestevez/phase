/** schema.org descriptions of the public pages, in the language the page is shown in, at that language's address. */
import { GLOSSARY, GLOSSARY_TERMS, glossaryAnchor } from "@/lib/glossary";
import { glossaryCopy } from "@/lib/glossary-copy";
import type { Language } from "@/lib/language";
import { localizedHref } from "@/lib/localized-href";
import { pageCopy } from "@/lib/page-copy";

export function websiteData(language: Language, siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Phase",
    url: new URL(localizedHref("/", language), siteUrl).href,
    description: pageCopy[language].siteDescription,
    inLanguage: language,
  };
}

export function glossaryData(language: Language, siteUrl: string) {
  const url = new URL(localizedHref("/glossary", language), siteUrl).href;
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: glossaryCopy[language].title,
    description: glossaryCopy[language].intro,
    url,
    inLanguage: language,
    hasDefinedTerm: GLOSSARY_TERMS.map((term) => ({
      "@type": "DefinedTerm",
      name: GLOSSARY[term][language].name,
      description: GLOSSARY[term][language].definition,
      url: `${url}#${glossaryAnchor(term)}`,
    })),
  };
}
