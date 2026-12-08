# Codebase audit — 2026-12-08

Scope: whole project, at `b5d802e` (#114).

## 1. Snapshot

Next.js 16.5 (App Router), React 19, TypeScript strict, Tailwind v4, Supabase with RLS, Gemini, Vitest, Playwright and pgTAP. About 24k lines of tracked code and docs without the lockfile. Lint, type check and build pass, `npm audit` reports 0 vulnerabilities, and `lib/` + `app/api/` line coverage is 93%. The logic layer and tests are unusually careful for a portfolio project; the weak spot is the UI layer, where one component holds most of the app's state.

What an interviewer would notice:

- Good: pure, tested logic in `lib/`; RLS proven with pgTAP; accessibility (focus management, live regions, axe in CI).
- Bad: `components/TransitsView.tsx` (1,282 lines); Supabase queries written inside components; a 450-line README.

## 2. Findings

| ID  | Area           | Finding                                                   | Location                                                           | Severity | Effort |
| --- | -------------- | --------------------------------------------------------- | ------------------------------------------------------------------ | -------- | ------ |
| F1  | Security       | No per-account limit on saved rows                        | `supabase/migrations/`                                             | High     | S      |
| F2  | Architecture   | `TransitsView` is a god component                         | `components/TransitsView.tsx:104`                                  | High     | L      |
| F3  | Architecture   | Supabase queries are spread across six UI files           | `components/`                                                      | Med      | M      |
| F4  | Error handling | Place search has no timeout, server or client             | `app/api/geocode/route.ts:55`, `components/PlaceSearch.tsx:87`     | Med      | S      |
| F5  | UI/UX          | Failed loads of journal and saved people offer no retry   | `JournalView.tsx:223,418`, `MyDataView.tsx:115`                    | Med      | S      |
| F6  | UI/UX          | My data confirms deletes with `window.confirm`            | `components/MyDataView.tsx:61`                                     | Med      | S      |
| F7  | Error handling | Chart calculation can throw outside `try` in two routes   | `api/chart/summary/route.ts:46`, `api/explain/route.ts:57`         | Low      | S      |
| F8  | Types          | Summary and place responses are used unvalidated          | `SummaryCard.tsx:75`, `PlaceSearch.tsx:102`                        | Low      | S      |
| F9  | Architecture   | Sample-data fallback adds a path users should never see   | `lib/transits/index.ts`, `mock-provider.ts`                        | Low      | M      |
| F10 | Conventions    | A few strings and colours bypass copy modules and tokens  | `NatalChartView.tsx:258`, `ChartWheel.tsx:18`, `lib/symbols.ts:44` | Low      | S      |
| F11 | UI/UX          | Feedback: server limit differs, focus is lost on success  | `lib/schemas.ts:54`, `FeedbackView.tsx:42`                         | Low      | S      |
| F12 | Security (CI)  | `ci.yml` has no explicit `permissions`                    | `.github/workflows/ci.yml`                                         | Low      | S      |
| F13 | Readability    | The sign-in dialog lives inside `AccountMenu` (502 lines) | `components/AccountMenu.tsx:192`                                   | Low      | S      |

## 3. Details

### F1. No per-account limit on saved rows

**Problem.** RLS limits _whose_ rows an account can write, not _how many_. With the public publishable key and any confirmed account, a script can insert unlimited `phase_saved_readings` (up to 128 KiB each) and `phase_profiles` rows through PostgREST. A few thousand readings would fill the free tier's 500 MB.

**Why it matters.** One account can stop saving for everyone. No data is exposed. Rated High because it can be done today; downgrade if you accept the risk for a demo.

**Fix.** A migration with a `before insert` trigger per table that rejects inserts over a cap (for example 1,000 readings and 100 people per user), a localized message for that error, and pgTAP tests. It has to reach the hosted project with `supabase db push` (see #121).

### F2. `TransitsView` is a god component

**Problem.** `Readings` is about 650 lines with 20+ `useState`, 8 refs and 7 effects. It owns the form, calculation requests, saved-people writes, today's saved reading, the leave guard, history restore, focus management and all result markup; `LeaveDialog` and date formatters sit in the same file.

**Why it matters.** It is the first file an interviewer opens, and every readings feature has to change it.

**Fix.** Extract in small, behaviour-preserving steps, covered by the existing e2e suites:

1. `components/readings/LeaveDialog.tsx` and `lib/readings/format.ts` (move only).
2. `useLeaveGuard(unsaved)` — the prompt state, click and `beforeunload` listeners.
3. `ResultsBar`, `TransitsError` and `ResultsView` components.
4. `useReadingRequest()` — submit, validate, load and retry, ideally with a `useReducer` replacing the related `useState` calls (`handleReset` currently resets 15 by hand).

### F3. Supabase queries are spread across UI files

**Problem.** `"phase_saved_readings"` is a string literal in `TransitsView.tsx:420`, `SaveReading.tsx:54,58,72` and `JournalView.tsx:30`; profile queries are in `TransitsView`, `MyDataView`, `EditPersonDialog` and `useProfiles`.

**Why it matters.** Components mix UI and persistence, the same filters and error codes (23503, 23505) are repeated, and none of it is unit-testable.

**Fix.** `lib/supabase/readings.ts` and `lib/supabase/profiles.ts` with typed functions (`findLatestReading`, `upsertReading`, `listReadings`, `deleteReading`, `saveProfile`…) that return outcomes the UI switches on. Do it before or with F2.

### F4. Place search has no timeout

**Problem.** The Nominatim `fetch` has no `signal`, and the browser's request has only a cancel-on-typing controller. A hung upstream leaves the spinner running, and the `inFlight` entry makes every identical search join the hung request.

**Fix.**

```ts
const res = await fetch(url, { headers, next: { revalidate }, signal: AbortSignal.timeout(8_000) });
```

and the same in `PlaceSearch`, showing the existing "search failed" message.

### F5. Failed loads offer no retry

**Problem.** The journal list, a saved reading and saved people show an error line only; the reader has to reload the page. Transits, chart and summaries all offer **Try again**.

**Fix.** Add the same retry button (bump a `reload` counter; `useProfiles` already returns `reload`).

### F6. My data confirms deletes with `window.confirm`

**Problem.** The journal and leave flows use the shared `Dialog`; deleting a person or all data uses the browser's native prompt, unstyled and with buttons in the browser's language, not the app's.

**Fix.** Generalize `DeleteReadingDialog` into a confirm dialog (title, body, confirm label) and use it for both.

### F7. Calculation outside `try` in two routes

**Problem.** `computeNatalChart` is wrapped in `/api/chart` but not in `/api/chart/summary` or `/api/explain`. A throw returns a non-JSON 500, against the shared error format.

**Fix.** Wrap it and return the same JSON 500, with a case in `error-format.test.ts`.

### F8. Unvalidated responses

**Problem.** `SummaryCard` passes `res.json()` straight to state, although `summaryResponseSchema` exists and `ExplanationsProvider` already parses its response. `PlaceSearch` types the geocode response by annotation only.

**Fix.** `setSummary(summaryResponseSchema.parse(value))`; the existing `catch` handles a bad shape.

### F9. Sample-data fallback

**Problem.** If the ephemeris throws, the app shows made-up transits labelled as sample data. `provider === "mock"` is then checked in several routes and components, and `mock-provider.ts` has 0% coverage.

**Why it matters.** The error state with **Try again** already exists and is more honest. "Why would you show fake results?" is an easy interview question.

**Fix.** Remove the provider and let the route return its 500. This changes behaviour and needs a README update.

### F10. Strings and colours outside the conventions

**Problem.** `"(predeterminado)" : "(default)"` is inline although `CLAUDE.md` puts user-facing strings in the copy modules; `TransitCard.tsx:29-66` switches on `language` for labels. Aspect and element colours use raw Tailwind palette classes, against "arcana tokens only".

**Fix.** Move the strings to `translations.ts`. Keep the semantic colours, but define them once as named tokens in `globals.css`.

### F11. Feedback form

**Problem.** The textarea caps at `MAX_FEEDBACK_LENGTH` (1000) while the API accepts 5000. On success the form unmounts and focus falls to `body`.

**Fix.** `.max(MAX_FEEDBACK_LENGTH)` in the schema; focus the success heading (`tabIndex={-1}`).

### F12. `ci.yml` permissions

**Problem.** The repository default is read-only today, but the workflow doesn't say so (`links.yml` does).

**Fix.** Top-level `permissions: { contents: read }`.

### F13. `AccountMenu.tsx`

**Problem.** Trigger, dropdown, sign-in/sign-up/recovery dialog, Google icon and two nearly identical `signOut` functions in one file.

**Fix.** Move `SignInDialog` to its own file and share one `signOut` helper.

## 4. Quick wins

F4, F7, F8, F11, F12, then F5 and F6.

## 5. Security summary

| Point                          | Status | Note                                                                                                       |
| ------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------- |
| Secrets & config               | 🟢     | No keys found in history; `.env*` ignored, `.env.example` present; non-publishable keys fail the build     |
| Dependencies                   | 🟡     | `npm audit` clean; third-party actions pinned; F12                                                         |
| Authentication & authorization | 🔴     | RLS on both tables with pgTAP tests; no service-role key in the app; no row quotas (F1)                    |
| Untrusted input                | 🟢     | Validated at every route; no `dangerouslySetInnerHTML`; redirects checked; model prompts use computed data |
| Browser hardening              | 🟢     | CSP (inline scripts allowed, documented trade-off), nosniff, frame deny; recovery cookies `HttpOnly`       |
| Errors & data exposure         | 🟢     | Generic errors, no personal data logged; rate limits are per instance, so best-effort (documented)         |

## 6. Strengths

- Calculations checked against Swiss Ephemeris reference charts.
- Gemini use is bounded: on request only, cached, de-duplicated, capped per minute and day, one retry under a deadline.
- Password recovery uses a separate short-lived session, bound to the form, with identical responses for unknown addresses.
- Four CI test layers: Vitest, pgTAP, guest and signed-in Playwright.
- Client bundle doesn't include the ephemeris.

Not findings: faded accent text (the one case left, `ExplainThis.tsx:61`, is a decorative list marker, as noted in #114). Scalability: journal is paginated; in-memory caches and limits are the first thing to move to a shared store if traffic grows, not worth doing now.

For `/readme` (#116): the environment variable table is split in two by a blank line; "What's next" lists shipped features (#23, #16, #24, #46); the CI section says browser and database tests run on pushes to `main` (pull requests only); far too long.

## 7. Proposed plan

1. `fix: cap saved rows per account` — F1
2. `fix: harden requests and routes` — F4, F7, F8, F11, F12
3. `fix: retry and confirm dialogs on journal and My data` — F5, F6
4. `refactor: move Supabase queries into lib` — F3
5. `refactor: split TransitsView` — F2 (and F13)
6. `chore: conventions` — F10
7. `refactor: drop the sample-data fallback` — F9
