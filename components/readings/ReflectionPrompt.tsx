"use client";

import { useContext } from "react";
import { Card } from "@josefinaestevez/ui";
import { ForSelfContext } from "@/components/ForSelf";
import { useLanguage } from "@/components/LanguageProvider";
import { pickReflectionPrompt } from "@/lib/reflection-prompt";
import { reflectionPromptTitle } from "@/lib/reflection-prompts";
import type { Transit } from "@/types";

/**
 * A curated question for today, chosen from the strongest transit (no AI). It is written for the
 * reader, so it is left out when the reading is someone else's.
 */
export default function ReflectionPrompt({ transits }: { transits: readonly Transit[] }) {
  const { language } = useLanguage();
  const forSelf = useContext(ForSelfContext);
  if (!forSelf) return null;

  return (
    <Card as="section" aria-labelledby="reflection-prompt-title" className="mb-6">
      <h2
        id="reflection-prompt-title"
        className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-accent"
      >
        {reflectionPromptTitle[language]}
      </h2>
      <p lang={language} className="font-serif text-xl font-light text-arcana-parchment">
        {pickReflectionPrompt(transits, language)}
      </p>
    </Card>
  );
}
