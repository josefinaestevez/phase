"use client";

// Before any Zod parse in the browser.
import "@/lib/zod-config";
import { createContext, useContext, useEffect, useTransition, type ReactNode } from "react";
import { Footer, LanguageSwitcher, type LinkProps } from "@josefinaestevez/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { saveLanguage } from "@/app/language-action";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/language";
import { isLocalizedPath, localizedHref, pathWithoutLanguage, splitLanguage } from "@/lib/localized-href";
import { translations } from "@/lib/translations";
import { pageCopy, names } from "@/lib/page-copy";
import { feedbackCopy } from "@/lib/feedback-copy";
import { glossaryCopy } from "@/lib/glossary-copy";
import { supportUrl } from "@/lib/support-url";

const LanguageContext = createContext<Language>("en");

/** Moves a public page to its address in `language`; other pages have one address, and the saved choice re-renders them. */
/** The language `showIn` is moving to, until it is on screen; the address changes before the layouts do. */
let moving: Language | null = null;

function showIn(router: ReturnType<typeof useRouter>, language: Language) {
  const { pathname, search, hash } = window.location;
  const path = pathWithoutLanguage(pathname);
  if (!isLocalizedPath(path)) return;
  moving = language;
  // Replace rather than push: both addresses are the same route, so a history entry for the other language
  // would come back from the router's cache in the wrong one.
  router.replace(localizedHref(path + search + hash, language), { scroll: false });
  // The router would only fetch the page itself; the layouts, which hold the language, need the refresh.
  // Entered details stay, as with any refresh.
  router.refresh();
}

export function LanguageProvider({
  children,
  language,
  hasPreference,
}: {
  children: ReactNode;
  language: Language;
  hasPreference: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // Migrate preferences from before Phase stored the choice in a cookie.
    try {
      if (hasPreference) {
        localStorage.removeItem(LANGUAGE_COOKIE);
        return;
      }
      const saved = localStorage.getItem(LANGUAGE_COOKIE);
      if (!isLanguage(saved)) return;
      void saveLanguage(saved)
        .then(() => {
          // A public page's address sets its language: move to the address in the saved one.
          if (saved !== language) showIn(router, saved);
        })
        .catch(() => {});
    } catch {
      // The browser may block access to local storage.
    }
    // Once per load: `language` changing afterwards is the visitor's own choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPreference]);
  useEffect(() => {
    // Back and Forward between /chart and /es/chart reuse the router's cache for that one route, which holds
    // the language last shown. When the address names another language than the one on screen, load it afresh.
    const { language: prefixed, path } = splitLanguage(pathname);
    const shown = prefixed ?? "en";
    if (shown === language) moving = null;
    else if (isLocalizedPath(path) && shown !== moving) window.location.reload();
  }, [pathname, language]);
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

// Written out in full so Next.js can inline it into the browser bundle.
const SUPPORT_URL = supportUrl(process.env.NEXT_PUBLIC_KOFI_URL);

/** The tip jar opens in a new tab, so a reading on screen is not lost. */
function FooterAnchor({ href, ...props }: LinkProps) {
  return href.startsWith("/") && !href.startsWith("//") ? (
    <Link href={href} {...props} />
  ) : (
    <a href={href} target="_blank" rel="noopener" {...props} />
  );
}

export function PhaseFooter() {
  const { language, copy, href, t } = useLanguage();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const switchTo = (choice: Language) =>
    startTransition(async () => {
      await saveLanguage(choice);
      showIn(router, choice);
    });
  return (
    <Footer
      linkComponent={FooterAnchor}
      links={[
        { href: href("/glossary"), label: glossaryCopy[language].link },
        { href: "/feedback", label: feedbackCopy[language].link },
        ...(SUPPORT_URL ? [{ href: SUPPORT_URL, label: t.supportLink }] : []),
      ]}
    >
      <LanguageSwitcher languages={languages} value={language} onChange={switchTo} label={copy.language} />
    </Footer>
  );
}
