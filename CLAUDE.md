@AGENTS.md

# Marea Astrology (formerly Phase)

Astrology reflection app: today's planetary transits against the user's natal chart, plus a full birth chart, in plain language. See `README.md` for details.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4; the shared theme and components from `@josefinaestevez/ui` 0.13 (shared with Veyra), with this app's palette set on its colour roles in `app/globals.css`
- `astronomy-engine` for ephemeris calculations, `geo-tz` for timezones, Zod Mini for validation (import `* as z` from `lib/zod.ts`)
- Supabase (auth + Postgres with RLS) for optional accounts; Upstash Redis (optional) for rate limits shared across instances. No AI: every reading is rule-based, with hand-written copy (the Gemini summaries were removed in #234; the last version is commit `be4beb0`)
- Vitest for unit and API tests, Playwright for browser smoke tests; GitHub Actions CI

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run format:check  # Prettier; npm run format fixes
npm test           # vitest run
npm run test:coverage  # v8 coverage of lib/ and app/api/; fails if lib/ lines drop below the minimum in vitest.config.mts (raise it over time); app/api/ is reported only
npx playwright install --only-shell chromium  # once per Playwright version
npm run test:e2e   # starts a dedicated Next.js dev server on port 3100
npm run test:e2e:csp  # e2e/csp.spec.ts against a production build on port 3102 (next dev relaxes the CSP)
npm run supabase:start  # local Postgres, auth and API (Docker) for the signed-in tests; supabase stop when done
npm run test:e2e:auth   # signed-in flows (playwright.auth.config.ts) against the local Supabase, dev server on port 3101
npm run build
supabase db start  # local Postgres (Docker) with supabase/migrations applied; supabase db reset after migration changes
npm run test:db    # supabase test db: pgTAP tests in supabase/tests/; supabase stop when done
```

CI (`.github/workflows/ci.yml`) runs lint, type check, Vitest with coverage (summary table in the job summary, fails if `lib/` line coverage drops below the minimum) and build, plus Playwright in a separate job with traces and screenshots uploaded on failure, the pgTAP database tests in another (`supabase db start`, then `npm run test:db`), and the signed-in Playwright tests in another (`npm run supabase:start`, then `npm run test:e2e:auth`). In CI (`CI` set, or `E2E_PRODUCTION=1` locally) both Playwright configs serve a production build with 4 workers instead of `next dev` with 1, so tests must not depend on each other or on dev-only behaviour. A `changes` job skips the pgTAP job unless `supabase/`, `package.json`, the lockfile, `ci.yml` or `scripts/check-migrations.sh` changes (old paths of moved files count) and the browser jobs when only docs change; skipped jobs report success to the required checks. Env vars are all optional and listed in `.env.example`. DB migrations live in `supabase/migrations/` and are applied by `.github/workflows/db-migrate.yml` when they merge to `main`, never by the SQL Editor; a migration ships in its own PR, before the code that needs it (README, "Database migrations").

## Structure

- `proxy.ts` (Next 16's middleware): sets each page's nonce Content-Security-Policy (`lib/security-headers.ts`) and serves `/es/...` from the same routes in Spanish via a request header, and redirects old `?lang=` links and visitors who prefer Spanish (`lib/language-routing.ts`); sends signed-out visitors of the pages in `lib/private-pages.ts` to `/sign-in?next=…`; links to public pages go through `localizedHref` (`lib/localized-href.ts`, which also lists the public pages for the sitemap)
- `app/`: routes; `(readings)` group for `/transits`, `/chart` and `/solar-return`, `journal/`, `account/` (the account page; `my-data/` redirects there), `glossary/`, `feedback/`, `sign-in/` (where signed-out visitors of private pages land), `auth/callback/` and `auth/recovery/` (password reset), `error.tsx` and `not-found.tsx`, and `api/` route handlers
- `components/`: React components (PascalCase `.tsx`) and hooks (`useX.ts`); `readings/`, `synastry/` and `account/` hold the pieces of the readings pages, the synastry page and the account menu; the chart, solar return and synastry views fetch through `readings/useReadingRequest.ts`, and transits through `requestTransits` (`lib/readings/requests.ts`), both on `postReading` (`lib/reading-request.ts`), which checks each reply (`lib/readings/replies.ts`)
- Supabase queries live in `lib/supabase/` (`readings.ts`, `profiles.ts`) and return outcomes; components don't build queries
- `lib/`: pure logic: `natal/`, `transits/` (provider behind `lib/transits/index.ts`), `geo/`, `supabase/`, validation, rate limiting, translations and copy modules
- `e2e/`: Playwright specs, `fixtures/` and `pages/`; `e2e/signed-in/`: signed-in specs and their fixtures (local Supabase)
- `types/index.ts`: shared types
- `supabase/migrations/`: schema, RLS and functions; `supabase/tests/`: pgTAP tests for them; `supabase/config.jsonc`: local Supabase for those tests and the signed-in browser tests only

## Conventions

- The app's name lives only in `lib/brand.ts` (`APP_NAME` in sentences and the header, `APP_FULL_NAME` in titles, metadata and the manifest); never type it in copy or code
- Imports use the `@/` alias
- Prettier: double quotes, semicolons, trailing commas (es5), 2 spaces, 120 columns (`npm run format`; CI runs `format:check`)
- `vitest` and `@vitest/coverage-v8` are pinned to the same exact version; upgrade them together
- Vitest tests are colocated as `*.test.ts` next to the source and cover pure logic in `lib/` and API routes.
- Colocation applies to single-route tests; cross-route API contract tests (like `app/api/error-format.test.ts`) live in `app/api/`.
- Database tests live in `supabase/tests/` as `*.test.sql` (pgTAP, one transaction rolled back per file, two test accounts in `auth.users`, switching with `set local role` and `request.jwt.claims`). A migration that adds or changes a table, policy or function updates them; when a policy changes on purpose, update the expected policy list in the matching `*_rls.test.sql`. Never point them at the linked project.
- Playwright browser tests live in `e2e/` as `*.spec.ts`, grouped by feature or page. Cover guest flows in English and Spanish. Use `e2e/fixtures/providers.ts` to stub the place-search proxy route; keep the chart/transit APIs real except when injecting a specific failure. Shared interactions go in `e2e/pages/`. Guest tests need no Supabase credentials.
- Signed-in browser tests live in `e2e/signed-in/` and run only with `playwright.auth.config.ts` (the guest config ignores that folder). Import `test` from `e2e/signed-in/fixtures.ts`: each worker gets its own local test accounts, whose rows are cleared before every test; sign in with `AccountMenu` from `e2e/pages/account.ts`. Every flow checks the database (the `db` fixture, service role) as well as the screen. Keys come from `supabase status`; never point these tests at the linked project.
- Styling is Tailwind utility classes with the theme's role tokens (`surface`, `text`, `text-secondary`, `text-muted`, `accent`, `danger`, `font-display`, `font-text`), never the `arcana-*` colours or `font-serif`/`font-sans`, which ui 0.13.0 removed (Tailwind's own `font-serif`/`font-sans` aren't the theme's faces), and the shared text styles `display-title` and `eyebrow` (`eyebrow` is recoloured in `app/globals.css`); hard-coded colors only for third-party brand marks (e.g. the Google logo, and the Apple sign-in button, whose black-or-white colors Apple's guidelines require) and the images drawn with `next/og` (`lib/share-image.tsx`, `lib/chart-image.tsx`), which can't read the CSS and copy the palette from `app/globals.css`
- User-facing copy follows the [voice and tone guide](https://github.com/josefinaestevez/veyra/blob/main/docs/voice.md) shared with Veyra (in the Veyra repo)
- User-facing strings go through `lib/translations.ts` or the copy modules (`lib/page-copy.ts`, `auth-copy.ts`, `journal-copy.ts`, `account-copy.ts`, `solar-return-copy.ts`, `profiles-copy.ts`, `glossary-copy.ts`, `explain-copy.ts`, `big-three-copy.ts`, `reading-about-copy.ts`, `transit-reading-copy.ts`, `start-here-copy.ts`, `transit-glance-copy.ts`, `chart-image-copy.ts`, `jump-to-copy.ts`), in English and Spanish. Term definitions live only in `lib/glossary.ts`; other copy (e.g. "What this means" in `lib/explain.ts`) reuses them rather than restating them
- An action that worked is confirmed in a toast through `useConfirmation` (`components/useConfirmation.ts`, on the ui `ToastProvider` in `LanguageProvider`), never an inline "… saved." line; an error stays next to what failed, in the ui `Alert` (`appearance="inline"`) (#356)
- Calculations run server-side in API routes, not in the client bundle
- Pull requests are squash-merged and the PR title is the commit title, written as a conventional commit (`feat:`, `fix:`, `chore:`, `ci:`, `docs:`) in the imperative; the branch commits go in the body (from `project-template`)

## Workflow

Claude Code commands live in `.claude/commands/`, except `/code-review`, which is built into Claude Code:

- `/qa-feature <description>`: run before every deploy
- `/qa-app`: full QA pass before releases or sharing the project
- `/codebase-audit [path]`: periodic review of code quality, security and scalability
- `/readme [focus]`: check the README against the code and rewrite it
- `/seo-audit [pages]`: check crawlability, metadata, canonical URLs and structured data; run it again when pages or routes change
- `/code-review high <PR>`: run after opening a PR, and fix what it finds before calling the PR ready
- Reports are saved in `docs/codebase-audit.md`, `docs/seo-audit.md` and `docs/qa/`
- Findings we keep from the other commands become GitHub issues labelled `P0` (exploitable now or breaks the app), `P1` or `P2`; fixes close them (`Closes #N`). `/code-review` findings are fixed in the PR itself, not filed as issues
- When you start work on an issue, assign it to the person who asked, before the first commit (`gh api -X POST repos/{owner}/{repo}/issues/{n}/assignees -f 'assignees[]=<login>'`), and put `Closes #N` in the PR body. `.github/workflows/project-status.yml` then moves the issue to In progress on the project board, and the board moves it to Done when the PR merges. Don't try to set the board's Status yourself: Claude sessions can't reach GitHub Projects
