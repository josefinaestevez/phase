"use client";

import { createContext, useContext, useEffect, useTransition, type ReactNode } from "react";
import { Footer, LanguageSwitcher } from "@josefinaestevez/ui";
import Link from "next/link";
import { saveLanguage } from "@/app/language-action";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/language";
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
  };
}

const languages = [
  { code: "en", label: "EN", name: "English" },
  { code: "es", label: "ES", name: "Español" },
] as const;

export function PhaseFooter() {
  const { language, copy } = useLanguage();
  const [, startTransition] = useTransition();
  return (
    <Footer
      linkComponent={Link}
      links={[
        { href: "/glossary", label: glossaryCopy[language].link },
        { href: "/feedback", label: feedbackCopy[language].link },
      ]}
    >
      <LanguageSwitcher
        languages={languages}
        value={language}
        onChange={(choice) => startTransition(() => saveLanguage(choice))}
        label={copy.language}
      />
    </Footer>
  );
}
