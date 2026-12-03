"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Footer, LanguageSwitcher, MORE_BY_JOSEFINA } from "@josefinaestevez/ui";
import { isLanguage, type Language } from "@/lib/language";
import { translations } from "@/lib/translations";
import { pageCopy, names } from "@/lib/page-copy";

const STORAGE_KEY = "phase-language";
const listeners = new Set<() => void>();
let currentLanguage: Language | undefined;

function getLanguage(): Language {
  if (currentLanguage) return currentLanguage;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // The browser may block storage.
  }
  return navigator.language.toLowerCase().split("-")[0] === "es" ? "es" : "en";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setLanguage(language: Language) {
  currentLanguage = language;
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The choice remains available in memory.
  }
  listeners.forEach((listener) => listener());
}

const serverLanguage = (): Language => "en";
const LanguageContext = createContext<Language>("en");

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, getLanguage, serverLanguage);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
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

export function PhaseLanguageSwitcher() {
  const { language, copy } = useLanguage();
  return <LanguageSwitcher languages={languages} value={language} onChange={setLanguage} label={copy.language} />;
}

const moreBy = MORE_BY_JOSEFINA.filter(({ label }) => label !== "Phase");

export function PhaseFooter() {
  const { copy } = useLanguage();
  return <Footer moreBy={moreBy} moreByLabel={copy.moreBy} />;
}
