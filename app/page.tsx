import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      {/* Star-like decorative dots */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 overflow-hidden opacity-30"
      >
        <div className="absolute left-1/4 top-1/5 h-1 w-1 rounded-full bg-amber-300" />
        <div className="absolute left-3/4 top-1/3 h-0.5 w-0.5 rounded-full bg-slate-300" />
        <div className="absolute left-1/2 top-2/3 h-0.5 w-0.5 rounded-full bg-amber-200" />
        <div className="absolute left-1/6 top-2/3 h-1 w-1 rounded-full bg-slate-400" />
        <div className="absolute left-5/6 top-1/5 h-0.5 w-0.5 rounded-full bg-amber-300" />
      </div>

      <div className="relative max-w-lg">
        {/* Logo / wordmark */}
        <div className="mb-2 text-sm font-medium tracking-[0.3em] text-amber-400 uppercase">
          Phase
        </div>

        {/* Headline */}
        <h1 className="mb-4 text-5xl font-light tracking-tight text-slate-100 sm:text-6xl">
          What&apos;s moving
          <br />
          <span className="text-amber-300">in your sky</span>
        </h1>

        {/* Subtitle */}
        <p className="mb-10 text-lg text-slate-400 leading-relaxed">
          Enter your birth details and see the planetary transits active in your
          life today — explained clearly, without the jargon.
        </p>

        {/* CTA */}
        <Link
          href="/transits"
          className="inline-block rounded-full bg-amber-400 px-8 py-3.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          See my transits
        </Link>

        {/* Disclaimer */}
        <p className="mt-8 text-xs text-slate-600">
          No sign-up required. Your data is never stored.
        </p>
      </div>
    </main>
  );
}
