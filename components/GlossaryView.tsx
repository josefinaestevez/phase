"use client";

import { useRef, useState } from "react";
import { Button, TextField } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import SiteHeader from "@/components/SiteHeader";
import {
  GLOSSARY,
  GLOSSARY_GROUPS,
  GLOSSARY_TERMS,
  glossaryAnchor,
  searchGlossary,
  type GlossaryTerm,
} from "@/lib/glossary";
import { glossaryCopy } from "@/lib/glossary-copy";
import { ASPECT_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";

const SYMBOLS: Partial<Record<GlossaryTerm, string>> = {
  ...PLANET_SYMBOLS,
  ...SIGN_SYMBOLS,
  ...ASPECT_SYMBOLS,
  retrograde: "℞",
};

export default function GlossaryView() {
  const { language } = useLanguage();
  const copy = glossaryCopy[language];
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const matches = new Set(searchGlossary(query, language));
  const searching = query.trim() !== "";
  const groups = GLOSSARY_GROUPS.map((group) => ({
    group,
    terms: GLOSSARY_TERMS.filter((term) => GLOSSARY[term].group === group && matches.has(term)),
  })).filter(({ terms }) => terms.length > 0);

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="font-serif text-3xl text-arcana-parchment">{copy.title}</h1>
        <p className="mt-3 text-arcana-mist">{copy.intro}</p>

        <div role="search" className="mt-8">
          <TextField
            ref={input}
            type="search"
            label={copy.search}
            hint={copy.searchHint}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-3">
            <p role="status" className="font-sans text-sm text-arcana-mist">
              {!searching
                ? copy.total(GLOSSARY_TERMS.length)
                : matches.size === 0
                  ? copy.noResults(query.trim())
                  : copy.matches(matches.size, GLOSSARY_TERMS.length)}
            </p>
            {searching && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                {copy.clear}
              </Button>
            )}
          </div>
        </div>

        {!searching && (
          <nav aria-label={copy.sections} className="mt-6">
            <ul className="flex flex-wrap gap-x-5">
              {GLOSSARY_GROUPS.map((group) => (
                <li key={group}>
                  <a
                    href={`#${group}`}
                    className="inline-flex min-h-11 items-center rounded-sm font-sans text-xs uppercase tracking-widest text-arcana-muted transition-colors hover:text-arcana-mist focus-ring"
                  >
                    {copy.groups[group]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-8 space-y-12">
          {groups.map(({ group, terms }) => (
            <section key={group} aria-labelledby={group}>
              <h2 id={group} className="scroll-mt-6 font-serif text-2xl text-arcana-accent">
                {copy.groups[group]}
              </h2>
              <div className="mt-4 divide-y divide-arcana-accent/10">
                {terms.map((term) => {
                  const text = GLOSSARY[term][language];
                  const anchor = glossaryAnchor(term);
                  return (
                    <article
                      key={term}
                      id={anchor}
                      aria-labelledby={`${anchor}-name`}
                      className="scroll-mt-6 rounded-lg py-5 target:bg-arcana-accent/5 target:px-4"
                    >
                      <h3 id={`${anchor}-name`} className="font-serif text-xl text-arcana-parchment">
                        {SYMBOLS[term] && (
                          <span className="mr-2 text-arcana-accent" aria-hidden>
                            {SYMBOLS[term]}
                          </span>
                        )}
                        {text.name}
                      </h3>
                      <p className="mt-2 font-sans text-arcana-parchment/90">{text.definition}</p>
                      <dl className="mt-3 space-y-2 font-sans text-sm leading-relaxed">
                        <div>
                          <dt className="font-medium text-arcana-mist">{copy.why}</dt>
                          <dd className="text-arcana-mist">{text.why}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-arcana-mist">{copy.where}</dt>
                          <dd className="text-arcana-mist">{text.where}</dd>
                        </div>
                      </dl>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
