import type { ReactNode } from "react";
import { cn } from "@josefinaestevez/ui";
import { glossaryHref, type GlossaryTerm } from "@/lib/glossary";
import { glossaryCopy } from "@/lib/glossary-copy";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Links a term to its glossary entry (or the whole glossary). Opens a new tab, so reading a
 * definition never leaves, or asks to leave, a reading on screen.
 */
export default function GlossaryLink({
  term,
  inline = false,
  children,
  className,
}: {
  term?: GlossaryTerm;
  /** In a dense list or sentence: no minimum height (inline links are exempt from WCAG 2.5.8). */
  inline?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { language, href } = useLanguage();
  return (
    <a
      href={href(term ? glossaryHref(term) : "/glossary")}
      target="_blank"
      rel="noopener"
      className={cn(
        "group items-center rounded-sm transition-colors hover:text-arcana-parchment focus-ring",
        inline ? "inline" : "inline-flex min-h-11",
        className
      )}
    >
      <span className="underline decoration-arcana-accent/40 underline-offset-4 group-hover:decoration-arcana-accent">
        {children}
      </span>
      <span aria-hidden className="ml-1 text-arcana-accent">
        ↗
      </span>
      <span className="sr-only"> {glossaryCopy[language].newTab}</span>
    </a>
  );
}
