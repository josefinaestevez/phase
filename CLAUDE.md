@AGENTS.md

# Phase

Astrology reflection app: today's planetary transits against the user's natal chart, plus a full birth chart, in plain language. See `README.md` for details.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4; shared `arcana` tokens and components from `@josefinaestevez/ui` (shared with Veyra)
- `astronomy-engine` for ephemeris calculations, `geo-tz` for timezones, Zod for validation
- Gemini (`@google/genai`) for optional summaries; Supabase (auth + Postgres with RLS) for optional accounts
- Vitest for tests; GitHub Actions CI

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npx tsc --noEmit
npm test           # vitest run
npm run build
```

CI (`.github/workflows/ci.yml`) runs lint, type check, tests and build. Env vars are in `.env.example` and all optional (`GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). DB migrations live in `supabase/migrations/` and are applied with the Supabase CLI, never the SQL Editor.

## Structure

- `app/`: routes; `(readings)` group for `/transits` and `/chart`, `journal/`, `my-data/`, `auth/callback/`, and `api/` route handlers
- `components/`: React components (PascalCase `.tsx`) and hooks (`useX.ts`)
- `lib/`: pure logic: `natal/`, `transits/` (provider behind `lib/transits/index.ts`), `geo/`, `supabase/`, validation, Gemini, rate limiting, translations
- `types/index.ts`: shared types
- `supabase/migrations/`: schema, RLS and functions

## Conventions

- Imports use the `@/` alias
- Tests are colocated as `*.test.ts` next to the source and cover pure logic in `lib/` and API routes
- Styling is Tailwind utility classes with `arcana-*` tokens; hard-coded colors only for third-party brand marks (e.g. the Google logo)
- User-facing strings go through `lib/translations.ts` (English and Spanish)
- Calculations run server-side in API routes, not in the client bundle
- Commit messages: short imperative sentences, no type prefix (from git history)

## Workflow

- `/qa-feature <description>`: run before every deploy
- `/qa-app`: full QA pass before releases or sharing the project
- `/code-review [path]`: periodic code-quality review
- Reports are saved in `docs/code-review.md` and `docs/qa/`
