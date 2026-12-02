# Phase

[![CI](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml/badge.svg)](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml)

A simple astrology-based reflection app that shows your planetary transits for today.

**Live demo:** https://phase-sandy.vercel.app/ — an MVP, built to explore the idea end to end.

Enter your birth date and place, and Phase calculates which planets are currently making aspects to the planets in your natal chart — explained in plain language, without mystical jargon. A second tab shows the full birth chart (carta natal) for the same details.

---

## What is a transit?

A **transit** occurs when a currently-moving planet forms a significant angular relationship (an *aspect*) to one of the planets in your natal chart. Transits are used in astrology as a tool for reflection — not prediction.

Phase shows the active transits in your chart today and offers grounded descriptions of what each one might mean.

---

## What is real vs mocked

| Feature | Status |
|---|---|
| Planetary position calculations | **Real** — uses [astronomy-engine](https://github.com/cosinekitty/astronomy-engine), a pure TypeScript ephemeris library |
| Natal chart from birth date | **Real** — accurate ecliptic longitudes for Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn; without a birth time, local noon at the birth place is assumed (Moon within ~±7.5°) |
| Today's transit positions | **Real** — same library, computed for current date |
| Aspect calculations | **Real** — conjunction, sextile, square, trine, opposition; fixed orbs of 8° (6° for sextiles) |
| Transit interpretations / descriptions | **Hand-written** — ~15 specific high-impact transits + a generic generator for all other combos |
| Geocoding (birth place → coordinates) | **Implemented** — explicit place search via Nominatim (OSM), cached and rate-limited server-side; returns lat/lon used for timezone resolution |
| Birth time input | **Implemented** — optional HH:MM field; timezone resolved automatically from birth place coordinates via `geo-tz` and converted to UTC with the DST rules in effect at birth; Moon accurate to <1° when provided |
| Birth chart (carta natal) | **Real** — Sun to Pluto with sign, degree, retrograde flag and house; Ascendant, Midheaven and 12 house cusps; aspects between natal planets; SVG wheel plus readable lists. See [Birth chart](#birth-chart) |
| House system | **Real** — Placidus, falling back to Whole Sign where Placidus is undefined (beyond the polar circles); needs a birth time |
| "Your day in plain words" summary | **AI-generated, optional** — Gemini (`gemini-3.5-flash-lite`) turns today's transits into a short jargon-free summary; hidden when `GEMINI_API_KEY` is unset |
| Glossary of terms | **Hand-written** — one-sentence explanations of each planet, aspect, "transit", "natal" and "orb", shown in each card and in a "How to read this" section |

Requests are validated at the API boundary (real calendar date, `HH:MM` time, coordinate ranges) and rejected with a `400`. If the ephemeris provider still throws, the app falls back to a mock provider; the result includes `"provider": "mock"` and the UI states that the transits shown are sample data, not the user's chart.

---

## Birth chart

After the transits load, the **Birth chart** tab (or "See your full birth chart" under the natal positions) calls `POST /api/chart` with the same birth details. It lives next to the transits rather than on its own URL because birth data is only kept in the page's memory: a separate route would have to put the date, time and coordinates in the URL or in browser storage. Once saved people land (#5), a per-person route can reuse the same component.

- **Planets**: Sun to Pluto, from the same apparent geocentric longitudes as the transits (true ecliptic and equinox of date). A planet is flagged retrograde when its longitude decreases over ±6 h around birth. The lunar nodes are not shown: astronomy-engine has no node function, and mean vs true node is a convention we'd rather choose deliberately than by default.
- **Angles**: the Midheaven and Ascendant come from the local apparent sidereal time (astronomy-engine's GAST plus the birthplace longitude) and the true obliquity of the ecliptic. Beyond the polar circles the Ascendant is taken on the side of the zodiac that follows the Midheaven, as Swiss Ephemeris and astro.com do.
- **Houses**: **Placidus**, computed with the iterative semi-arc method: cusps 11 and 12 sit one and two thirds of the way along the diurnal semi-arc from the Midheaven, cusps 2 and 3 likewise along the nocturnal semi-arc from the IC, and each cusp is refined until its own declination stops moving it. Where Placidus is undefined (|latitude| ≥ 90° − obliquity, about 66.6°, where some degrees never rise or set) or any cusp fails to converge or comes out of order, the chart uses **Whole Sign** houses (the rising sign is the 1st house) and says so. The UI always names the system used.
- **No birth time**: houses, Ascendant and Midheaven are hidden with a short explanation; planets are cast for local noon at the birthplace, as for transits, so the Moon may be off by up to about 6–7°. If the birthplace timezone can't be resolved, houses are hidden too.
- **Aspects**: conjunction, sextile, square, trine and opposition between natal planets, with the transit orbs (8°, 6° for sextiles), tightest first.
- **Wheel**: inline SVG with the Ascendant on the left and the zodiac counter-clockwise; crowded planet glyphs are spread apart with leader lines to their true degree. It is a picture with a short text alternative; every value is also in the lists below it, which are what screen readers and small screens rely on.
- **"Your chart in plain words"**: optional Gemini summary, only requested when the reader presses the button, never on load. `POST /api/chart/summary` builds the prompt from the computed chart only, caches per birth date, time and coordinates for 24 h (500 entries), shares the per-client limits of `/api/summary` (separate counters) and the same instance-wide Gemini caps, so it adds no extra model budget.

Accuracy is checked against Swiss Ephemeris (see [Tests](#tests)): planets agree within about 11″ and angles and cusps within 1″ on the reference charts.

---

## Plain-language summary

After the transits render, the results page makes a separate `POST /api/summary` request with the same birth details. The server validates them exactly like `/api/transits`, recomputes the transits itself and builds the prompt only from those computed values, so no free-form client text reaches the model. Gemini replies in JSON (`headline`, `summary`, `themes`, `gentle_suggestion`), which is validated with zod; malformed output is retried once (see below for the shared retry budget). The prompt asks for reflection rather than prediction, warm and grounded language and no astrology jargon, and the card carries a one-line disclaimer saying so.

The project runs on the **Gemini free tier** (about 10 requests per minute and a few hundred per day for the whole app). To stay inside it, model calls are limited on several levels, all in memory and so best-effort per server instance:

- **Per client**: 10 summary requests per minute (5 for requests without a client IP).
- **Per instance**: at most 8 Gemini calls in any rolling 60 s and 200 in any rolling 24 h (sliding windows, so a burst across a minute boundary cannot exceed the cap) (`GEMINI_CALLS_PER_MINUTE` and `GEMINI_CALLS_PER_DAY` in `lib/gemini.ts`).
- **Cache**: summaries are kept for up to 3 hours (never past the end of the UTC day), keyed by birth date, time, coordinates and the exact transit set they describe (each transit's aspect and intensity), at most 500 entries. When a transit starts, ends or changes strength, the next request gets a fresh summary. Concurrent identical requests share one call, so repeat visits cost nothing.

Each model call is capped at 15 s (`GEMINI_TIMEOUT_MS`), and one summary gets 18 s in total (`GEMINI_DEADLINE_MS`), retries included, and the route answers `504` when the deadline runs out. Each summary gets at most one retry, whichever comes first: after malformed output, or 800 ms after a transient Gemini error (503 `UNAVAILABLE`, e.g. "high demand", or 500 `INTERNAL`). So the worst case is two model calls per summary, and a retry is only started if at least 5 s of the deadline are left (`MIN_ATTEMPT_MS`). When Gemini reports a quota error (429, `RESOURCE_EXHAUSTED` or 402) or the instance budget is spent, the route answers `503` with a `Retry-After` header and never retries. The page checks on the server whether `GEMINI_API_KEY` is set and only requests a summary if it is; if the transits are sample data or the request fails or takes more than 22 s, the card is simply left out.

**Privacy**: today's transit list (planets, aspects and orbs, never names, places or birth details) is sent to Google Gemini, and the card says so. Google may use free-tier prompts to improve its products, so use a paid tier if that matters for your deployment.

---

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm

### Install and run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Optionally copy `.env.example` to `.env.local` and fill it in:

   | Variable | Required | Purpose |
   | --- | --- | --- |
   | `GEMINI_API_KEY` | no | "Your day in plain words" summary; the card is hidden without it |

   `npm run build` and the rest of the app work with none of these set.

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

---

## Project structure

```
phase/
├── app/
│   ├── layout.tsx              # Root layout, metadata, global styles
│   ├── page.tsx                # Home page — hero + CTA
│   ├── globals.css             # Tailwind base + minimal custom CSS
│   ├── transits/
│   │   └── page.tsx            # Server page: checks whether the summary is enabled, renders TransitsView
│   └── api/
│       ├── chart/
│       │   ├── route.ts        # POST /api/chart — natal chart for the submitted birth details
│       │   └── summary/
│       │       └── route.ts    # POST /api/chart/summary — on-demand Gemini summary of the chart
│       ├── geocode/
│       │   └── route.ts        # GET /api/geocode — cached, rate-limited Nominatim proxy
│       ├── summary/
│       │   └── route.ts        # POST /api/summary — cached, rate-limited Gemini summary of today's transits
│       └── transits/
│           └── route.ts        # POST /api/transits — validates input, calls transit service
│
├── components/
│   ├── TransitsView.tsx        # Transit form + results with "Today's transits" / "Birth chart" tabs
│   ├── NatalChartView.tsx      # Birth chart tab: wheel, planets, angles, houses, aspects
│   ├── ChartWheel.tsx          # Decorative SVG chart wheel
│   ├── BirthForm.tsx           # Birth date, optional time and place
│   ├── PlaceSearch.tsx         # Place search with an accessible result listbox
│   ├── TransitCard.tsx         # Individual transit display card with term explanations
│   ├── SummaryCard.tsx         # "Your day in plain words" card, loaded after the results
│   ├── HowToRead.tsx           # Collapsible guide to reading the results
│   └── LoadingSpinner.tsx      # Animated loading indicator
│
├── lib/
│   ├── validation.ts           # Pure request validation for /api/transits and /api/summary
│   ├── gemini.ts               # Gemini client, instance-wide call caps, timeout and quota errors
│   ├── schemas.ts              # Zod schema for the model's summary output
│   ├── summary.ts              # Summary prompt built from server-computed transits
│   ├── glossary.ts             # Plain-language definitions of planets, aspects and terms
│   ├── translations.ts         # User-facing strings for the summary, glossary and guide
│   ├── rate-limit.ts           # In-memory cache, rate limiters and client IP helper for API routes
│   ├── summary-http.ts         # Error responses shared by the two summary routes
│   ├── symbols.ts              # Planet, sign and aspect glyphs and colours
│   ├── zodiac.ts               # Sign order (client-safe)
│   ├── natal/
│   │   ├── chart.ts              # Natal chart: planets, retrograde, houses, aspects
│   │   ├── houses.ts             # Sidereal time, ASC/MC, Placidus and Whole Sign cusps
│   │   ├── angles.ts             # Degree helpers (client-safe)
│   │   ├── wheel.ts              # Glyph collision spreading for the wheel
│   │   ├── format.ts             # Sign / degree / arcminute formatting
│   │   ├── interpretations.ts    # Plain-language house themes
│   │   └── summary.ts            # Gemini prompt and cache key for the chart summary
│   ├── geo/
│   │   └── timezone.ts         # IANA timezone from coordinates; DST-aware local time → UTC
│   └── transits/
│       ├── index.ts              # Service entry point — ephemeris, mock fallback on failure
│       ├── ephemeris-provider.ts # Real calculations via astronomy-engine
│       ├── mock-provider.ts      # Static fallback data
│       └── interpretations.ts    # Text generator for transit descriptions
│
└── types/
    └── index.ts                # Shared TypeScript types (BirthData, Transit, etc.)
```

### Key design decisions

- **Transit service is isolated**: the `lib/transits/` layer has a clean interface (`fetchTransits(birthData)`) that the API route calls. Swapping in a different provider (e.g. an external API) requires changing only `lib/transits/index.ts`.
- **Server-side calculation**: the ephemeris runs in the API route, not in the browser bundle. This keeps client JS small and makes the calculation layer easy to replace.
- **No database, no auth**: birth data is passed per-request and never persisted; the summary cache holds only birth date, time, coordinates and the transit set in memory for up to 3 hours.
- **Fallback provider**: if the real calculation fails, a mock result is returned with `provider: "mock"` and clearly labeled as sample data.
- **Consistent ephemeris frame**: every body's longitude is apparent geocentric, relative to the true ecliptic and equinox of date.
- **Nominatim etiquette**: place lookup is an explicit search (no search-as-you-type), results are cached for 24 h, upstream calls are spaced at least 1 s apart and each client is limited to 10 searches per minute. Limits are in-memory, so they are best-effort per server instance.

---

## Upgrading the transit provider

To replace the ephemeris provider with an external API:

1. Create a new file in `lib/transits/`, e.g. `api-provider.ts`, implementing the same signature:
   ```ts
   export async function getTransitsFromAPI(birthData: BirthData, today: Date): Promise<TransitResult>
   ```
2. Update `lib/transits/index.ts` to call your new provider instead of `getTransits`.

No changes needed in the API route, components, or types.

---

## What's next (beyond MVP)

- Upcoming transits (next 30 days)
- Save and revisit your chart
- Lunar nodes and other points in the birth chart
- A per-person birth chart route once saved people (#5) exist

---

## Tests

Unit tests use [Vitest](https://vitest.dev/) and cover the pure logic in `lib/`: aspect math, UTC offsets, local time → UTC conversion across DST transitions, request validation, a known-date ephemeris check (the Sun at 0° at the March 2024 equinox), summary request validation, prompt building, caching, call caps, the overall deadline, transient-error retries, timeouts and quota handling with a stubbed Gemini client, tolerance of the summary output schema and glossary completeness.

Birth chart tests (`lib/natal/`) cover house maths (cusp order, polar fallback, house lookup), glyph spreading, formatting, retrograde detection and natal aspects, plus four reference charts compared with Swiss Ephemeris 3.00 output from Astrodienst's public [swetest page](https://www.astro.com/swisseph/swetest.htm): Albert Einstein (Astrodatabank AA birth data, Placidus), a Berlin birth on the 1990 spring-forward day (through the DST-aware timezone conversion), Buenos Aires (southern hemisphere) and Tromsø (69°N, Whole Sign fallback). Tolerances are 0.1° for planets and 0.5° for angles and cusps; the observed differences are under 12″ and 1″.

```bash
npm test
```

---

## CI

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, type check, tests and a production build on pushes to `main` and on pull requests.

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

---

## License

[MIT](LICENSE) © 2026 Josefina Estevez
