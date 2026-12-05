import type { ReactNode } from "react";
import { cn } from "@josefinaestevez/ui";
import { glossaryHref, type GlossaryTerm } from "@/lib/glossary";
import { glossaryCopy } from "@/lib/glossary-copy";
import { useLanguage } from "./LanguageProvider";

/**
 * Links a term to its glossary entry (or the whole glossary). Opens a new tab, so reading a
 * definition never leaves, or asks to leave, a reading on screen.
 */
export default function GlossaryLink({ term, children, className }: {
  term?: GlossaryTerm;
  children: ReactNode;
  className?: string;
}) {
  const { language } = useLanguage();
  return (
    <a
      href={term ? glossaryHref(term) : "/glossary"}
      target="_blank"
      rel="noopener"
      className={cn(
        "group inline-flex min-h-11 items-center gap-1 rounded-sm transition-colors hover:text-arcana-parchment focus-ring",
        className,
      )}
    >
      <span className="underline decoration-arcana-accent/40 underline-offset-4 group-hover:decoration-arcana-accent">{children}</span>
      <span aria-hidden className="text-arcana-accent">↗</span>
      <span className="sr-only"> {glossaryCopy[language].newTab}</span>
    </a>
  );
}
