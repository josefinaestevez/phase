"use client";

import { createContext, useContext, useEffect, useTransition, type ReactNode } from "react";
import { Footer, LanguageSwitcher } from "@josefinaestevez/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveLanguage } from "@/app/language-action";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/language";
import { isLocalizedPath, localizedHref, pathWithoutLanguage } from "@/lib/localized-href";
import { translations } from "@/lib/translations";
import { pageCopy, names } from "@/lib/page-copy";
import { feedbackCopy } from "@/lib/feedback-copy";
import { glossaryCopy } from "@/lib/glossary-copy";

const LanguageContext = createContext<Language>("en");

export function LanguageProvider({
  children,
  language,
  hasPreference,
}: {
  children: ReactNode;
  language: Language;
  hasPreference: boolean;
}) {
  useEffect(() => {
    // Migrate preferences from before Phase stored the choice in a cookie.
    try {
      if (hasPreference) {
        localStorage.removeItem(LANGUAGE_COOKIE);
        return;
      }
      const saved = localStorage.getItem(LANGUAGE_COOKIE);
      if (isLanguage(saved)) void saveLanguage(saved).catch(() => {});
    } catch {
      // The browser may block access to local storage.
    }
  }, [hasPreference]);
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const language = useContext(LanguageContext);
  return {
    language,
    locale: language === "es" ? "es" : "en-US",
    t: translations[language],
    copy: pageCopy[language],
    names: names[language],
    /** A link to `path` in the language shown: `/es/chart` for `/chart` in Spanish. */
    href: (path: string) => localizedHref(path, language),
  };
}

const languages = [
  { code: "en", label: "EN", name: "English" },
  { code: "es", label: "ES", name: "Español" },
] as const;

export function PhaseFooter() {
  const { language, copy, href } = useLanguage();
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Saves the choice, then moves a public page to its address in that language. Other pages have one address,
  // and the saved choice re-renders them.
  const switchTo = (choice: Language) =>
    startTransition(async () => {
      await saveLanguage(choice);
      const { pathname, search, hash } = window.location;
      const path = pathWithoutLanguage(pathname);
      if (!isLocalizedPath(path)) return;
      router.push(localizedHref(path + search + hash, choice), { scroll: false });
      // Both addresses are the same route, so the router would only fetch the page itself; the layouts, which
      // hold the language, need the refresh. Entered details stay, as with any refresh.
      router.refresh();
    });
  return (
    <Footer
      linkComponent={Link}
      links={[
        { href: href("/glossary"), label: glossaryCopy[language].link },
        { href: "/feedback", label: feedbackCopy[language].link },
      ]}
    >
      <LanguageSwitcher languages={languages} value={language} onChange={switchTo} label={copy.language} />
    </Footer>
  );
}
