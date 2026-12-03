import { buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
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
          What&apos;s moving
          <br />
          <span className="text-arcana-accent">in your sky</span>
        </h1>

        {/* Subtitle */}
        <p className="mb-10 font-sans text-lg text-arcana-mist leading-relaxed">
          Enter your birth details and see the planetary transits active in your
          life today — explained clearly, without the jargon.
        </p>

        {/* CTA */}
        <Link
          href="/transits"
          className={buttonVariants({ shape: "pill", size: null, className: "px-8 py-3.5 text-sm" })}
        >
          See my transits
        </Link>

        <p className="mt-8 font-sans text-xs text-arcana-mist/30">
          No sign-up required. Your data is never stored.
        </p>
      </div>
    </main>
  );
}
