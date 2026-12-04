"use client";

import { buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import AccountMenu from "@/components/AccountMenu";
import { useLanguage } from "@/components/LanguageProvider";

export default function HomePage() {
  const { copy } = useLanguage();
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <div className="absolute right-4 top-2 z-10">
        <AccountMenu />
      </div>
      {/* Subtle radial glow behind content */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 40%, color-mix(in srgb, var(--color-arcana-accent) 7%, transparent) 0%, transparent 70%)",
        }}
      />

      <div className="relative max-w-lg">
        {/* Wordmark */}
        <div className="mb-4 font-serif text-arcana-accent/60 tracking-[0.35em] uppercase text-sm">
          Phase
        </div>

        {/* Headline */}
        <h1 className="mb-5 font-serif font-light text-5xl sm:text-6xl leading-tight text-arcana-parchment">
          {copy.heroStart}
          <br />
          <span className="text-arcana-accent">{copy.heroEnd}</span>
        </h1>

        {/* Subtitle */}
        <p className="mb-10 font-sans text-lg text-arcana-mist leading-relaxed">
          {copy.heroIntro}
        </p>

        {/* CTAs: today's transits, or the birth chart on its own */}
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/transits"
            className={buttonVariants({ shape: "pill", size: null, className: "px-8 py-3.5 text-sm" })}
          >
            {copy.heroCta}
          </Link>
          <Link
            href="/transits?view=chart"
            className={buttonVariants({ variant: "ghost", shape: "pill", size: null, className: "px-8 py-3.5 text-sm" })}
          >
            {copy.heroChartCta}
          </Link>
        </div>

        <p className="mt-8 font-sans text-xs text-arcana-mist">
          {copy.privacy}
        </p>
      </div>
    </main>
  );
}
