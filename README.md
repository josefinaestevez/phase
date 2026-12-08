# Phase

[![CI](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml/badge.svg)](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml)

An astrology-based reflection app: today's planetary transits against your birth chart, and the full chart, in plain language. For people who are curious about astrology and don't speak its jargon.

## Demo

**Live:** https://phase-sandy.vercel.app/ (an MVP, built to explore the idea end to end).

![Today's transits: the strongest aspects to a natal chart, each described in plain language](docs/images/transits.png)

![Birth chart: the SVG wheel with planets, houses and aspect lines](docs/images/chart.png)

## What it does

- **Transits** (`/transits`): today's aspects from the moving planets to your natal planets, each with a description and its terms explained.
- **Birth chart** (`/chart`): SVG wheel, planets, lunar nodes, Ascendant and Midheaven, houses in six systems and natal aspects.
- **Explain this**: every section opens a static explanation built from the glossary, then a short AI paragraph.
- **Plain-words overview**: an AI summary of the day or the chart, only when you press the button.
- **Glossary** (`/glossary`) and **feedback** form (`/feedback`).
- **Optional accounts**: save birth details for yourself and others, keep transit readings in **My journal** (`/journal`), and see, edit or delete what's stored in **My data** (`/my-data`).
- English and Spanish. Everything except accounts, AI text and feedback works with no environment variables.

Transits are meant for reflection, not prediction.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS 4
- [astronomy-engine](https://github.com/cosinekitty/astronomy-engine) for positions, `geo-tz` for birthplace time zones, Nominatim (OpenStreetMap) for place search
- Supabase (auth and Postgres with row-level security), optional
- Gemini (`gemini-3.5-flash-lite`) for the AI text, Resend for feedback email, both optional
- Zod for validation; Vitest, Playwright and pgTAP for tests
- Hosted on Vercel

## Built with my libraries

- [`@josefinaestevez/ui`](https://github.com/josefinaestevez/ui): the `arcana` theme and shared components (header, footer and language switcher, buttons, cards, dialogs, fields, disclosures, 404), shared with Veyra.

## Getting started

You need Node.js 26 (see `.nvmrc`) and npm.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build, then npm start
```

All environment variables are optional. Copy `.env.example` to `.env.local` to set them.

| Variable                               | Without it                                                   |
| -------------------------------------- | ------------------------------------------------------------ |
| `GEMINI_API_KEY`                       | No AI summaries or paragraphs                                |
| `NEXT_PUBLIC_SUPABASE_URL`             | No accounts (needs both Supabase variables)                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Only a publishable key (`sb_publishable_…`) passes the build |
| `RESEND_API_KEY`                       | Sending feedback fails with `503`                            |
| `FEEDBACK_TO_EMAIL`                    | Same; it's the inbox that receives feedback                  |

### Accounts (optional)

In the Supabase project:

1. Keep email confirmation on and enable the [Google provider](https://supabase.com/docs/guides/auth/social-login/auth-google).
2. For each origin (local, production, previews), add `<origin>/auth/callback**` and `<origin>/auth/recovery` to the Redirect URLs. The `**` is required, because the callback carries the page to return to in its query string.
3. Keep the default confirmation and reset-password email links. They must be opened in the browser that asked for them.
4. Apply the migrations with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), never through the SQL Editor:

```bash
supabase login
supabase link --project-ref <project-ref>
supabase db push --remote --dry-run   # review
supabase db push --remote
```

The migrations in [`supabase/migrations/`](supabase/migrations/) create the readings and saved-people tables, their row-level security, `phase_delete_my_data()` and per-account limits (500 readings, 100 people). Apply new ones before deploying code that needs them.

`supabase/config.jsonc` is for the local test stack only: don't run `supabase config push`.

## Scripts and checks

| Command                 | What it does                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `npm run lint`          | ESLint                                                         |
| `npm run format:check`  | Prettier (`npm run format` fixes)                              |
| `npm run typecheck`     | `tsc --noEmit`                                                 |
| `npm test`              | Vitest: pure logic in `lib/`, API routes                       |
| `npm run test:coverage` | Same, failing if `lib/` line coverage drops below 85%          |
| `npm run test:e2e`      | Playwright guest flows in English and Spanish, with axe checks |
| `npm run test:e2e:auth` | Playwright signed-in flows, checking the database as well      |
| `npm run test:db`       | pgTAP: row-level security, constraints and functions           |
| `npm run build`         | Production build                                               |

Before the browser tests, once per Playwright version: `npx playwright install --only-shell chromium`. The guest tests need no accounts or keys, and stub place search, Gemini and email.

The database and signed-in tests need Docker and the Supabase CLI, and only ever touch a local stack:

```bash
supabase db start        # for test:db
npm run supabase:start   # for test:e2e:auth
supabase stop            # when done
```

[CI](.github/workflows/ci.yml) runs lint, format check, type check, coverage and build on pull requests and on pushes to `main` (except documentation-only pushes). The database and browser tests run on pull requests; browser tests skip drafts. A [weekly job](.github/workflows/links.yml) checks the Markdown links.

## Project structure

```
app/                 routes; (readings)/ holds /transits and /chart, api/ the route handlers
components/          React components and hooks; readings/ and account/ for those screens
lib/                 pure logic and copy
  natal/             birth chart: houses, nodes, aspects, wheel layout
  transits/          transit calculation behind index.ts
  readings/          requests and formatting for the readings pages
  supabase/          client, config and all database queries
e2e/                 Playwright specs; signed-in/ runs against local Supabase
supabase/            migrations, pgTAP tests, local config
types/               shared types
docs/qa/             QA reports
```

## Technical decisions

**Positions are calculated on the server, from a library rather than an API.** astronomy-engine runs in the route handlers, so there's no key, quota or ephemeris in the client bundle. The trade-off is owning the astrology maths: houses, angles and nodes are written here (`lib/natal/`) and checked against Swiss Ephemeris output on four reference charts (planets within 11″, nodes within 8″, angles and cusps within 0.3″). The transit source sits behind `lib/transits/index.ts`; if it throws, the app says so and offers to try again.

**The AI never sees what the user typed.** The server recomputes the transits or chart and builds the prompt from those values only: no names, places or birth details reach Gemini, and there's no free text to inject. The output is validated with Zod. The trade-off is less personal writing. Google may use free-tier prompts to improve its products.

**AI text is on demand, with hard limits.** Summaries need a button press and each "Explain this" paragraph loads on first open, which keeps a free-tier key within quota. Each client gets 10 requests a minute, each instance 8 model calls a minute and 200 a day, with caching and one retry within an 18 s deadline. These limits are in memory, so on serverless hosting they are best-effort per instance.

**Authorization lives in the database.** The browser talks to Supabase with a publishable key, and row-level security decides what each account can touch; per-account caps are a database trigger, because a client-side limit could be skipped. That's why the policies and functions have their own tests (`supabase/tests/`).

**Birth data is kept only when asked.** Guests' details stay in memory: not in the URL or browser storage, so a reload clears them. A saved reading stores positions and a short fingerprint of the birth details, not the details. The trade-off: positions still reveal the birth date, so **Delete my data** removes readings too.

Other things worth knowing:

- Birth dates from 1800 to today at the birthplace. Local times before 1970 are best-effort, because time-zone data is incomplete.
- Without a birth time, local noon is assumed, houses and angles are hidden, and results that depend on the Moon are marked ≈.
- Placidus and Koch fall back to Whole Sign beyond the polar circles.
- Aspect orbs are 8° (6° for sextiles); in the birth chart, 10° (7°) with the Sun or Moon.
- Place search is explicit, cached and rate-limited, to respect Nominatim's usage policy.
- Security headers, including a CSP that allows inline scripts rather than per-request nonces, are set in `lib/security-headers.ts`.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Josefina Estevez
