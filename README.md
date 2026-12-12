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
- **What this means**: every section opens a static explanation built from the glossary, then a short AI paragraph.
- **Solar return** (`/solar-return`): the chart for the exact moment the Sun returns to its natal longitude in a year you pick, cast for the birthplace or another place, read against the birth chart first (a bi-wheel, the year's focus, where the return's angles and planets fall in the birth houses, and its aspects to the birth planets), then its own wheel, planets, houses and aspects. Signed-in readers can save a return to the journal (each year and place is its own entry, dated by its return moment, so a future year sorts first), with the summary they asked for, and are asked before leaving one unsaved.
- **Synastry** (`/synastry`): two birth charts compared, for saved people or details typed in. The key contacts first (up to five, ranked by the planets involved, the aspect and how tight it is, leaving out contacts between the outer planets that a generation shares), then one bi-wheel (the first person inside), the aspects between the two charts grouped by theme (attraction, communication, support, friction), tightest first, and each person's planets in the other's houses, with what each brings there, the focus and bond houses marked, and any planets on the other person's Ascendant or Midheaven (which also count toward the key contacts), and each person's element and modality balance next to the two together. Nothing is stored unless a signed-in reader saves the comparison to the journal, which keeps both names and both charts (with any summary asked for), not the places.
- **Plain-words overview**: an AI summary of the day, of the chart, of a solar return year or of a synastry, only when you ask for it. A saved person’s chart summary is kept with their details, until those change.
- **A question for today**: a curated reflection question (English and Spanish, no AI) chosen from your strongest transit; not shown on someone else's reading.
- **Glossary** (`/glossary`) and **feedback** form (`/feedback`).
- **Optional accounts**: save birth details for yourself and others, keep transit readings, solar returns and synastries in **My journal** (`/journal`), and see, edit or delete what's stored in **My data** (`/my-data`). Opening either signed out leads to a sign-in page (`/sign-in`) that comes back to the page after signing in.
- English and Spanish. The public pages have a Spanish address under `/es` (`/es/chart`, `/es/glossary`, …) with `hreflang` links between the two; the signed-in pages keep one address and follow the saved choice. Everything except accounts, AI text and feedback works with no environment variables.

Transits are meant for reflection, not prediction.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS 4
- [astronomy-engine](https://github.com/cosinekitty/astronomy-engine) for positions, `geo-tz` for birthplace time zones, Open-Meteo geocoding (GeoNames) for place search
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

| Variable                                             | Without it                                                                                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY`                                     | No AI summaries or paragraphs                                                                                                                              |
| `NEXT_PUBLIC_SUPABASE_URL`                           | No accounts (needs both Supabase variables)                                                                                                                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`               | Only a publishable key (`sb_publishable_…`) passes the build                                                                                               |
| `RESEND_API_KEY`                                     | Sending feedback fails with `503`                                                                                                                          |
| `FEEDBACK_TO_EMAIL`                                  | Same; it's the inbox that receives feedback                                                                                                                |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limits and the Gemini cap are counted per instance; on Vercel the Upstash integration sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which also work |
| `NEXT_PUBLIC_KOFI_URL`                               | No tip jar link in the footer                                                                                                                              |

### Accounts (optional)

In the Supabase project:

1. Keep **Confirm email** on (Authentication → Sign In / Providers → Email) and enable the [Google provider](https://supabase.com/docs/guides/auth/social-login/auth-google). Until its confirmation link is opened, an email and password account gets no session: sign-up says to check the inbox, signing in says the email isn't confirmed yet, and both offer to send the email again.
2. For each origin (local, production, previews), add `<origin>/auth/callback**` and `<origin>/auth/recovery` to the Redirect URLs. The `**` is required, because the callback carries the page to return to in its query string.
3. Keep the default confirmation and reset-password email links. They must be opened in the browser that asked for them.
   The built-in mailer sends only a few emails an hour and isn't meant for production: set up custom SMTP under **Authentication → Emails → SMTP Settings** (for example Resend, which the feedback form already uses), raise the email limit under **Authentication → Rate Limits**, and update the privacy page if the provider changes.
4. Apply the migrations with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), never through the SQL Editor:

```bash
supabase login
supabase link --project-ref <project-ref>
supabase db push --remote --dry-run   # review
supabase db push --remote
```

That is for setting up your own project. After that, [`db-migrate.yml`](.github/workflows/db-migrate.yml) applies new migrations when they merge to `main` (see [Database migrations](#database-migrations)).

The migrations in [`supabase/migrations/`](supabase/migrations/) create the readings and saved-people tables, their row-level security, `phase_delete_my_data()` and per-account limits (500 readings, 100 people).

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

### Database migrations

New migrations reach the hosted database on their own: `db-migrate.yml` runs `supabase db push` when a change to `supabase/migrations/` merges to `main`. Run by hand from the Actions tab, it only lists what would run unless you tick **Apply**. Vercel deploys the code at the same time, in either order, so:

- A migration goes in its own PR, merged (and applied) before the PR with code that needs it.
- It must also work with the code already live: add columns, tables or constraints the old code tolerates first, and remove things in a later PR.
- A migration already on `main` is never edited; add a new one, dated after the latest on `main`. The database job checks both on every PR (`scripts/check-migrations.sh`), and `db-migrate.yml` checks again before applying, so update a migration PR's branch before merging it.

It reads one secret from the Production environment (**Settings → Environments → Production**, deployment branches limited to `main`): `SUPABASE_DB_URL`, the **Session pooler** connection string (port 5432) from the project's **Connect** dialog, with the database password filled in and URL-encoded. GitHub's runners have no IPv6, which the direct database host needs.

## Project structure

```
app/                 routes; (readings)/ holds /transits, /chart and /solar-return, synastry/ the Synastry page, api/ the route handlers
proxy.ts             serves /es addresses from the same routes, in Spanish (lib/language-routing.ts), sets each page's nonce CSP, and sends signed-out visitors of private pages to sign in (lib/private-pages.ts)
components/          React components and hooks; readings/ and account/ for those screens
lib/                 pure logic and copy
  natal/             birth chart: houses, nodes, aspects, wheel layout
  transits/          transit calculation behind index.ts
  readings/          requests and formatting for the readings pages
  supabase/          client, config and all database queries
e2e/                 Playwright specs; signed-in/ runs against local Supabase
supabase/            migrations, pgTAP tests, local config
types/               shared types
docs/                runbooks, audit reports (codebase-audit.md, seo-audit.md) and QA reports in qa/
```

## Technical decisions

**Positions are calculated on the server, from a library rather than an API.** astronomy-engine runs in the route handlers, so there's no key, quota or ephemeris in the client bundle. The trade-off is owning the astrology maths: houses, angles and nodes are written here (`lib/natal/`) and checked against Swiss Ephemeris output on four reference charts (planets within 11″, nodes within 8″, angles and cusps within 0.3″). The transit source sits behind `lib/transits/index.ts`; if it throws, the app says so and offers to try again.

**The AI never sees what the user typed.** The server recomputes the transits or chart and builds the prompt from those values only: no names, places or birth details reach Gemini, and there's no free text to inject. The output is validated with Zod. The trade-off is less personal writing. Google may use free-tier prompts to improve its products.

**AI text is on demand, with hard limits.** Summaries need a press (a button, or the title row on Transits) and each "Explain this" paragraph loads on first open, which keeps a free-tier key within quota. Each client gets 10 requests a minute, and the app 8 model calls a minute and 200 a day, with caching and one retry within an 18 s deadline. With Upstash Redis configured these limits hold across serverless instances; without it, or when it is down, each instance counts in memory, so a store outage loosens the limits instead of breaking the AI text. The hard ceiling is on Google's side: see the [quota and key runbook](docs/ai-quota.md).

**Authorization lives in the database.** The browser talks to Supabase with a publishable key, and row-level security decides what each account can touch; per-account caps are a database trigger, because a client-side limit could be skipped. That's why the policies and functions have their own tests (`supabase/tests/`).

**Spanish has its own addresses, from the same pages.** `proxy.ts` serves `/es/chart` from the `/chart` route and passes the language on in a request header, so there's no `[lang]` folder and the readings pages keep one shared layout. Links go through `localizedHref` (`lib/localized-href.ts`), and each public page names its address in both languages (`hreflang`, sitemap) with English as the default. A visitor who saved Spanish, or whose browser asks for it first, is sent from an English address to the Spanish one; crawlers send neither, so they see English and find Spanish through the links. Opening a Spanish address, or an old `?lang=` link (which moves permanently to the `/es` address), saves that language, so pages with one address, sign-out and the 404 follow it. The trade-off: the router sees the two addresses as one route, so the language switcher replaces the history entry and refreshes the layouts, and Back or Forward to an address whose language isn't the one on screen reloads it.

**Private pages redirect on the server, the rest stay put.** `proxy.ts` asks Supabase Auth about the session only for the pages in `lib/private-pages.ts` (the journal and My data) and the sign-in page: a signed-out visitor gets a 307 to `/sign-in?next=…`, a signed-in one on the sign-in page goes on to `next`, and `next` is only followed when it is a path on the site. When Auth can't answer (offline, 5xx, rate limited), the page loads and decides, so an outage doesn't send signed-in readers to sign in. Saving on a public page keeps the sign-in window, so the reader stays where they are. Same as Veyra's. An account whose email isn't confirmed counts as signed out (`sessionState()`), as a backstop: the guard is the **Confirm email** setting itself, since with it off Supabase marks new accounts confirmed at sign-up, and row-level security checks only `auth.uid()`.

**Birth data is kept only when asked.** Guests' details stay in memory: not in the URL or browser storage, so a reload clears them. A saved reading stores positions and a short fingerprint of the birth details, not the details. The trade-off: positions still reveal the birth date, so **Delete my data** removes readings too.

Other things worth knowing:

- Birth dates from 1800 to today at the birthplace. Local times before 1970 are best-effort, because time-zone data is incomplete.
- Without a birth time, local noon is assumed, houses and angles are hidden, and results that depend on the Moon are marked ≈.
- Placidus and Koch fall back to Whole Sign beyond the polar circles.
- Aspect orbs are 8° (6° for sextiles); in the birth chart, 10° (7°) with the Sun or Moon.
- Place search runs as the reader types (after a short pause), cached and rate-limited per client; Open-Meteo's geocoding API is free for non-commercial use with attribution (CC BY 4.0).
- Pages get a Content-Security-Policy with a fresh nonce on every request from `proxy.ts`, so only the scripts and inline styles Next.js renders run; the other security headers, and a lock-down policy for the API, come from `next.config.ts`. Both are built in `lib/security-headers.ts`.

## Contributing and security

User-facing copy and AI prompts follow the [voice and tone guide](https://github.com/josefinaestevez/veyra/blob/main/docs/voice.md), shared with Veyra.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Josefina Estevez
