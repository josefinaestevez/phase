"use client";

import { useContext, type ReactNode } from "react";
import { cn } from "@josefinaestevez/ui";
import GlossaryLink from "@/components/GlossaryLink";
import { ForSelfContext } from "@/components/ForSelf";
import { useLanguage } from "@/components/LanguageProvider";
import { explainCopy } from "@/lib/explain-copy";
import { explain, type ExplainSection, type RichText } from "@/lib/explain";

/**
 * "Explain this" for one section of a reading (#23): a disclosure with static text on what the section
 * is, how to read it and why it matters, linked to the glossary. Worded for whoever the nearest
 * ForSelfContext says the reading is for.
 *
 * `children` render below the static text, inside the same panel, and `onToggle` reports each open
 * and close; ExplainSection uses them to load the personalised paragraph the first time the reader
 * opens the section. The panel stays mounted while closed, so anything loaded into it is kept.
 */
export default function ExplainThis({
  section,
  context,
  onToggle,
  children,
  className,
}: {
  section: ExplainSection;
  /** Names the section for screen readers, e.g. the transit or planet, so each toggle is distinct. */
  context: string;
  onToggle?: (open: boolean) => void;
  children?: ReactNode;
  className?: string;
}) {
  const { language } = useLanguage();
  const forSelf = useContext(ForSelfContext);
  const copy = explainCopy[language];
  const explanation = explain(section, { language, forSelf });

  return (
    <details className={cn("group", className)} onToggle={(event) => onToggle?.(event.currentTarget.open)}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-sm font-sans text-sm text-arcana-accent hover:text-arcana-parchment focus-ring [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none"
        >
          ›
        </span>
        {copy.toggle}
        <span className="sr-only"> ({context})</span>
      </summary>
      <div className="mt-1 space-y-2 border-l border-arcana-accent/15 pl-3 font-sans text-xs leading-relaxed text-arcana-mist">
        <p>
          <Label>{copy.what}</Label>
          <Rich text={explanation.what} />
        </p>
        <p>
          <Label>{copy.how}</Label>
          <Rich text={explanation.how} />
        </p>
        {explanation.points.length > 0 && (
          <ul className="list-disc space-y-1 pl-4 marker:text-arcana-accent/60">
            {explanation.points.map((text, i) => (
              <li key={i}>
                <Rich text={text} />
              </li>
            ))}
          </ul>
        )}
        <p>
          <Label>{copy.why}</Label>
          <Rich text={explanation.why} />
        </p>
        {explanation.approximate && (
          <p>
            <Rich text={explanation.approximate} />
          </p>
        )}
        {children}
      </div>
    </details>
  );
}

function Label({ children }: { children: string }) {
  return <span className="font-medium text-arcana-parchment/80">{children}. </span>;
}

function Rich({ text }: { text: RichText }) {
  return text.map((segment, i) =>
    typeof segment === "string" ? (
      <span key={i}>{segment}</span>
    ) : (
      <GlossaryLink key={i} term={segment.term} inline>
        {segment.text}
      </GlossaryLink>
    )
  );
}
