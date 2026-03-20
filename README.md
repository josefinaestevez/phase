# Phase

A simple astrology-based reflection app that shows your planetary transits for today.

Enter your birth date and place, and Phase calculates which planets are currently making aspects to the planets in your natal chart — explained in plain language, without mystical jargon.

---

## What is a transit?

A **transit** occurs when a currently-moving planet forms a significant angular relationship (an *aspect*) to one of the planets in your natal chart. Transits are used in astrology as a tool for reflection — not prediction.

Phase shows the active transits in your chart today and offers grounded descriptions of what each one might mean.

---

## What is real vs mocked

| Feature | Status |
|---|---|
| Planetary position calculations | **Real** — uses [astronomy-engine](https://github.com/cosinekitty/astronomy-engine), a pure TypeScript ephemeris library |
| Natal chart from birth date | **Real** — accurate ecliptic longitudes for Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn |
| Today's transit positions | **Real** — same library, computed for current date |
| Aspect calculations | **Real** — conjunction, sextile, square, trine, opposition with configurable orbs |
| Transit interpretations / descriptions | **Hand-written** — ~15 specific high-impact transits + a generic generator for all other combos |
| Geocoding (birth place → coordinates) | **Implemented** — place autocomplete via Nominatim (OSM); returns lat/lon used for timezone resolution |
| Birth time input | **Implemented** — optional HH:MM field; timezone resolved automatically from birth place coordinates via `geo-tz`, Moon accurate to <1° when provided |
| House system | **Not implemented** — out of scope for MVP (birth time + coordinates are available when needed) |

If the ephemeris provider throws at runtime, the app automatically falls back to a mock provider so the UI never hard-crashes. The result will include `"provider": "mock"` and the UI shows a notice.

---

## Getting started

### Prerequisites

- Node.js 18+
- npm or yarn

### Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project structure

```
phase/
├── app/
│   ├── layout.tsx          # Root layout, metadata, global styles
│   ├── page.tsx            # Home page — hero + CTA
│   ├── globals.css         # Tailwind base + minimal custom CSS
│   ├── transits/
│   │   └── page.tsx        # Transit form + results (client component, single page flow)
│   └── api/
│       └── transits/
│           └── route.ts    # POST /api/transits — validates input, calls transit service
│
├── components/
│   ├── BirthForm.tsx       # Controlled form for birth date + place
│   ├── TransitCard.tsx     # Individual transit display card
│   └── LoadingSpinner.tsx  # Animated loading indicator
│
├── lib/
│   └── transits/
│       ├── index.ts              # Service entry point — try ephemeris, fallback to mock
│       ├── ephemeris-provider.ts # Real calculations via astronomy-engine
│       ├── mock-provider.ts      # Static fallback data
│       └── interpretations.ts   # Text generator for transit descriptions
│
├── types/
│   └── index.ts            # All shared TypeScript types (BirthData, Transit, etc.)
│
└── README.md
```

### Key design decisions

- **Transit service is isolated**: the `lib/transits/` layer has a clean interface (`fetchTransits(birthData)`) that the API route calls. Swapping in a different provider (e.g. an external API) requires changing only `lib/transits/index.ts`.
- **Server-side calculation**: the ephemeris runs in the API route, not in the browser bundle. This keeps client JS small and makes the calculation layer easy to replace.
- **No database, no auth**: birth data is passed per-request and never persisted.
- **Fallback provider**: if the real calculation fails, a mock result is returned with `provider: "mock"` so the UI degrades gracefully.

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

- Birth time input for accurate Moon and rising sign
- Geocoding birth place for precise calculations
- Upcoming transits (next 30 days)
- Save and revisit your chart

---

## Git setup

If you haven't initialized git yet:

```bash
git init
git add .
git commit -m "Initial commit — Phase MVP"
```

To push to GitHub:

```bash
# Create a repo on GitHub first, then:
git remote add origin https://github.com/YOUR_USERNAME/phase.git
git branch -M main
git push -u origin main
```

Or with the GitHub CLI:

```bash
gh repo create phase --private --source=. --remote=origin --push
```
