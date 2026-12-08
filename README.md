# Phase

[![CI](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml/badge.svg)](https://github.com/josefinaestevez/phase/actions/workflows/ci.yml)

A simple astrology-based reflection app that shows your planetary transits for today.

**Live demo:** https://phase-sandy.vercel.app/ — an MVP, built to explore the idea end to end.

Enter your birth date and place, and Phase calculates which planets are currently making aspects to the planets in your natal chart — explained in plain language, without mystical jargon. **Birth chart** in the header shows the full birth chart (carta natal) for the same details.

## Features

- **Transits** (`/transits`): today's transits to your natal planets, each with a hand-written description and term explanations, plus your natal positions and a "How to read this" guide.
- **Explain this**: every section of a reading (each transit card, the natal positions, the chart wheel, each planet, the lunar nodes, the angles, the houses and the aspects) opens a short plain-words explanation of what it is, how to read it and why it matters, with glossary links, then a short Gemini paragraph on what it may mean for this person, loaded the first time the section is opened (see [Plain-words explanations](#plain-words-explanations)).
- **Birth chart** (`/chart`): wheel, planets with sign, degree, house and retrograde flag, lunar nodes, Ascendant and Midheaven, houses in six systems and natal aspects.
- **Glossary** (`/glossary`): every astrology term Phase uses (planets, signs, houses, aspects, chart points and techniques) with a plain definition, why it matters and where it shows up, searchable, with a stable anchor per term (`/glossary#orb`). Linked from the footer, "How to read this" and each inline term list (opening in a new tab, so a reading on screen stays put).
- **English and Spanish**, chosen in the footer and remembered in a cookie.
- **Optional accounts** (Supabase; email and Google sign-in, password reset): save your own and other people's birth details, save transit readings to **My journal** (`/journal`), and see, edit or delete what's stored in **My data** (`/my-data`).
- Works as a guest with no environment variables set.

Plain-words overviews written by Gemini (**Explain my day in plain words** on Transits, **Describe my chart in plain words** on Birth chart) are generated only when the reader presses the button (see [Plain-language summary](#plain-language-summary)).

---

## What is a transit?

A **transit** occurs when a currently-moving planet forms a significant angular relationship (an _aspect_) to one of the planets in your natal chart. Transits are used in astrology as a tool for reflection — not prediction.

Phase shows the active transits in your chart today and offers grounded descriptions of what each one might mean.

---

## What is real vs mocked

| Feature                                                             | Status                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Planetary position calculations                                     | **Real** — uses [astronomy-engine](https://github.com/cosinekitty/astronomy-engine), a pure TypeScript ephemeris library                                                                                                                                                                                               |
| Natal chart from birth date                                         | **Real** — accurate ecliptic longitudes for Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn; without a birth time, local noon at the birth place is assumed (Moon within ~±7.5°)                                                                                                                                      |
| Today's transit positions                                           | **Real** — same library, computed for current date                                                                                                                                                                                                                                                                     |
| Aspect calculations                                                 | **Real** — conjunction, sextile, square, trine, opposition; transits use fixed orbs of 8° (6° for sextiles); the birth chart widens them for the Sun and Moon (see [Birth chart](#birth-chart))                                                                                                                        |
| Transit interpretations / descriptions                              | **Hand-written** — ~15 specific high-impact transits + a generic generator for all other combos                                                                                                                                                                                                                        |
| Geocoding (birth place → coordinates)                               | **Implemented** — explicit place search via Nominatim (OSM), cached and rate-limited server-side; returns lat/lon used for timezone resolution                                                                                                                                                                         |
| Birth time input                                                    | **Implemented** — optional HH:MM field; timezone resolved automatically from birth place coordinates via `geo-tz` and converted to UTC with the DST rules in effect at birth; Moon accurate to <1° when provided                                                                                                       |
| Birth chart (carta natal)                                           | **Real** — Sun to Pluto with sign, degree, retrograde flag and house; lunar nodes; Ascendant, Midheaven and 12 house cusps; aspects between natal planets; SVG wheel plus readable lists. See [Birth chart](#birth-chart)                                                                                              |
| House systems                                                       | **Real** — Placidus (default), Koch, Whole Sign, Equal, Porphyry and Regiomontanus, chosen under "Chart settings"; Placidus and Koch fall back to Whole Sign beyond the polar circles; needs a birth time                                                                                                              |
| Lunar nodes                                                         | **Real** — true (osculating, default) or mean node, chosen under "Chart settings"                                                                                                                                                                                                                                      |
| "Your day in plain words" and "Your chart in plain words" summaries | **AI-generated, on request** — Gemini (`gemini-3.5-flash-lite`) turns today's transits or the birth chart into a short jargon-free summary, only after the reader presses its button; not offered when `GEMINI_API_KEY` is unset                                                                                       |
| "Explain this" per section                                          | **Hand-written, static** — framing in `lib/explain-copy.ts`, combined with the glossary's definitions and the reading's data (planet, sign, house, aspect, orb) in `lib/explain.ts`; plus an **AI-generated, on open** paragraph per section (Gemini, `lib/explain-ai.ts`), not offered when `GEMINI_API_KEY` is unset |
| Glossary of terms                                                   | **Hand-written** — one definition per term in `lib/glossary.ts`, shown inline in each card, in "How to read this" and in the chart's terms, and in full (with why it matters and where it appears) on `/glossary`                                                                                                      |

The form and calculation APIs accept real calendar birth dates from **January 1, 1800 through today at the birthplace**, inclusive (UTC when the birthplace time zone can't be determined). Birth times and coordinates are also validated at the API boundary. Every API error is JSON with a non-2xx status and an `error` message; rejected birth details return `400` with the `field` to highlight (`birthDate`, `birthTime` or `birthPlace`) when there is one, and out-of-range dates add `birthDateError`; send `language: "es"` for a Spanish range message (English is the default). The summary routes validate only after checking for a Gemini key (`503` without one), so they return the same `400` only when Gemini is configured. Historical local birth times are best-effort, particularly before 1970, because time-zone data for older dates is incomplete. If the transit ephemeris provider still throws, the app falls back to a mock provider; the result includes `"provider": "mock"` and the UI states that the transits shown are sample data, not the user's chart.

---

## Birth chart

Transits and the birth chart are two views of the same page: **Transits** and **Birth chart** in the header (and **See my birth chart** on the home page) go to `/transits` and `/chart`. Both pages share one results component through their layout (`app/(readings)/layout.tsx`), so moving between them keeps the results on screen. Signing out reloads the page and clears them. The first time the chart view is shown (or "See your full birth chart" under the natal positions is clicked), it calls `POST /api/chart` with the same birth details. Each page calculates only what it shows: submitting on `/chart` doesn't calculate transits until Transits is opened, and a transits failure never hides the chart (the Transits view offers a retry). For signed-in readers, what a page shows and isn't saved is protected: on Transits, today's transits not in the journal (**Save reading**); on Birth chart, birth details not saved yet (**Save details**, with a name, since the chart is drawn from them). On either page, changing person, **Change details**, going to any other page (including the other readings page) and **Sign out** first ask whether to save it (save, **Don't save** or **Cancel**), and reloading or closing the tab shows the browser's own warning. Both views share the in-page form state, so Phase doesn't need to put the birth details in the URL or browser storage.

When browser Back or Forward leaves an unsaved signed-in reading within the tab, returning to that history entry restores it from memory. The birth details and results are never written to browser storage. Reloading the page clears this in-memory history.

Above the results, a bar shared by both pages shows the person (a dropdown for signed-in readers with saved people), their full birth date, time and place, and **Change details**. The birth details wrap on narrow screens. **Change details** goes back to the form with those details (for a saved person, with **Update … saved details** available). Server-side summary caching is described below.

- **Planets**: Sun to Pluto, from the same apparent geocentric longitudes as the transits (true ecliptic and equinox of date). A planet is flagged retrograde when its longitude decreases over ±6 h around birth.
- **Lunar nodes**: the North Node and the South Node opposite it, with sign, degree and house, and ☊ ☋ on the wheel. The default is the **true (osculating) node**, the node of the Moon's instantaneous orbit, computed from astronomy-engine's geocentric Moon position and velocity (orbit normal r × v rotated into the true ecliptic of date). The **mean node** is the smoothed node from Meeus' polynomial (Astronomical Algorithms, eq. 47.7) plus nutation in longitude. Against Swiss Ephemeris the mean node agrees within 0.2″ and the true node within 8″ on the reference charts. Nodes take part in aspects only as conjunctions within 5° (conjunct the South Node = opposite the North Node).
- **Angles**: the Midheaven and Ascendant come from the local apparent sidereal time (astronomy-engine's GAST plus the birthplace longitude) and the true obliquity of the ecliptic. Beyond the polar circles the Ascendant is taken on the side of the zodiac that follows the Midheaven, as Swiss Ephemeris and astro.com do.
- **Houses** (`lib/natal/houses.ts`, one pure function per system sharing RAMC, obliquity, Ascendant and Midheaven):
  - **Placidus** (default): iterative semi-arc method; cusps 11 and 12 sit one and two thirds of the way along each cusp's own diurnal semi-arc from the Midheaven, cusps 2 and 3 likewise along the nocturnal semi-arc from the IC.
  - **Koch** (birthplace / GOH): the Midheaven degree's diurnal and nocturnal semi-arcs are trisected in oblique ascension, and each cusp is the degree rising on the birthplace horizon at that time.
  - **Regiomontanus**: the celestial equator is divided into 30° arcs from the meridian and projected onto the ecliptic through the north and south points of the horizon.
  - **Porphyry**: each quadrant between the angles is split into three equal arcs of longitude.
  - **Equal**: 30° houses from the exact Ascendant; the Midheaven is shown separately and is not the 10th cusp.
  - **Whole Sign**: the rising sign is the 1st house, each following sign the next.
- **Polar latitudes**: Placidus and Koch are undefined where some degrees never rise or set (|latitude| ≥ 90° − obliquity, about 66.6°), and are also rejected if any cusp fails to converge or the cusps come out of order. The chart then uses Whole Sign houses and says which system was asked for. Regiomontanus, Porphyry, Equal and Whole Sign keep working; beyond the polar circles the Ascendant is taken on the side of the zodiac after the Midheaven (as in Swiss Ephemeris), and Regiomontanus cusps are kept in zodiacal order with the MC on cusp 10 (Swiss Ephemeris lists the same points in reverse there: its cusp n is our cusp 14 − n, so house numbers for Regiomontanus charts beyond the polar circles differ from astro.com's, a planet in its house n being in our house 13 − n). At the poles themselves the Ascendant is undefined, so latitudes are capped at ±89.9° for the angles and houses.
- **Chart settings**: a collapsed "Chart settings" section in the birth chart view lets readers who already work with a particular system pick the house system and node type. `/api/chart` returns every house system and both nodes (about 5 KB in all), so switching is instant and needs no new request; the choice lives in component state only, like the birth data.
- **No birth time**: planets are cast for local noon at the birthplace, as for transits, so the Moon may be off by up to about 6–7°, and houses, Ascendant and Midheaven are hidden. One notice on Transits and Birth chart (`components/BirthTimeNotice.tsx`, copy in `lib/birth-time-copy.ts`) says what is less accurate, why, and where to find a birth time, and marks the results that depend on it with ≈ (the natal Moon, its aspects and transits to it; rules in `lib/readings/birth-time.ts`). **Add birth time** opens a time field in place and recalculates with the other details kept; signed in, the time is also saved to the person's details when "Update … saved details" is ticked. A reading saved without a time is never changed: the time gives a new reading, and today's saved reading is reused only when it was calculated for the same details: readings keep no birth details, only whether a time was given and a fingerprint of the date, time and coordinates (`birthDetailsKey` in `lib/journal.ts`), so a changed time gives a new reading; readings saved before the fingerprint compare only whether a time was given. If the birthplace timezone can't be resolved, houses are hidden too.
- **Aspects**: conjunction, sextile, square, trine and opposition between natal planets, tightest first. Orbs (`lib/natal/orbs.ts`) follow the common natal convention: 10° when the Sun or Moon is involved (7° for sextiles), otherwise 8° (6° for sextiles). Transits keep their own 8° / 6°.
- **Wheel**: inline SVG with the Ascendant on the left and the zodiac counter-clockwise; crowded planet glyphs are spread apart with leader lines to their true degree. It is a picture with a short text alternative; every value is also in the lists below it, which are what screen readers and small screens rely on.
- **"Your chart in plain words"** (see [Plain-language summary](#plain-language-summary)): optional Gemini summary, only requested when the reader presses the button, never on load. `POST /api/chart/summary` builds the prompt from the computed chart only, as shown with the reader's house system and node type. Summary cache entries are reusable for 24 h (500 entries), keyed by birth date, time, coordinates, house system, node type and language. This route shares the per-client limits of `/api/summary` (separate counters) and the same instance-wide Gemini caps, so it adds no extra model budget.

Transit and birth chart calculations each wait up to 15 seconds for the API response. If the request times out, the view offers **Try again** and lets the reader change their birth details.

When a summary can't be generated, the button gives way to a short message and a "Try again" button, which gets focus. Changing a chart setting resets the chart's button, so a summary always matches the chart shown; switching language resets both buttons, so a summary in the other language is only generated if the reader asks again.

Accuracy is checked against Swiss Ephemeris (see [Tests](#tests)): planets agree within about 11″, angles and cusps in every house system within 0.3″ and the nodes within 8″ on the reference charts.

---

## Plain-language summary

Both summaries are **on request** (#23): the Transits page shows **Explain my day in plain words** and the Birth chart **Describe my chart in plain words** ("… this day / this chart" for someone else's details), and nothing is sent to Gemini until the reader presses one. Pressing it moves focus to the loading card (`aria-busy`, in a polite live region); a failure is announced and focus moves to **Try again**. Today's reading already saved in the journal shows the summary it was saved with, if any, and no button.

When the reader asks for the day summary, the page makes a separate `POST /api/summary` request with the same birth details. The server validates them exactly like `/api/transits`, recomputes the transits itself and builds the prompt only from those computed values, so no free-form client text reaches the model. Gemini replies in JSON (`headline`, `summary`, `themes`, `gentle_suggestion`), which is validated with zod; malformed output is retried once (see below for the shared retry budget). The prompt asks for reflection rather than prediction, warm and grounded language and no astrology jargon, and the card carries a one-line disclaimer saying so.

The project runs on the **Gemini free tier** (about 10 requests per minute and a few hundred per day for the whole app). To stay inside it, model calls are limited on several levels, all in memory and so best-effort per server instance:

- **Per client**: 10 summary requests per minute (5 for requests without a client IP).
- **Per instance**: at most 8 Gemini calls in any rolling 60 s and 200 in any rolling 24 h (sliding windows, so a burst across a minute boundary cannot exceed the cap) (`GEMINI_CALLS_PER_MINUTE` and `GEMINI_CALLS_PER_DAY` in `lib/gemini.ts`).
- **Cache**: transit summaries are reusable for up to 3 hours (never past the end of the UTC day), keyed by birth date, time, coordinates, language and the exact transit set they describe, at most 500 entries. When a transit starts, ends or changes strength, the next request gets a fresh summary. Concurrent identical requests share one call. Neither summary cache is account storage: both are in process memory, and expired entries may remain until looked up, evicted or the process exits.

Each model call is capped at 15 s (`GEMINI_TIMEOUT_MS`), and one summary gets 18 s in total (`GEMINI_DEADLINE_MS`), retries included, and the route answers `504` when the deadline runs out. Each summary gets at most one retry, whichever comes first: after malformed output, or 800 ms after a transient Gemini error (503 `UNAVAILABLE`, e.g. "high demand", or 500 `INTERNAL`). So the worst case is two model calls per summary, and a retry is only started if at least 5 s of the deadline are left (`MIN_ATTEMPT_MS`). When Gemini reports a quota error (429, `RESOURCE_EXHAUSTED` or 402) or the instance budget is spent, the route answers `503` with a `Retry-After` header and never retries. The page checks on the server whether `GEMINI_API_KEY` is set and only offers the buttons if it is (and, on Transits, only for real, non-empty transits); if the request fails or takes more than 22 s, the reader sees the failure message with **Try again**.

**Privacy**: today's transit list (planets, aspects and orbs, never names, places or birth details) is sent to Google Gemini, and the card says so. Google may use free-tier prompts to improve its products, so use a paid tier if that matters for your deployment.

## Plain-words explanations

Each section of a reading has an **Explain this** disclosure (`components/ExplainThis.tsx`): on Transits, each transit card and the natal positions; on Birth chart, the wheel, each planet (sign and house), the lunar nodes (one for both), the Ascendant and Midheaven, the houses and the aspects. Opening it shows, at once and without any request, what the section is, how to read it and why it matters, for readers new to astrology, with terms linked to their glossary entries (`GlossaryLink`, inline).

The text is static and built from the data rather than written per combination (`lib/explain.ts`): a planet's explanation combines the glossary definitions of that planet, its sign and its house with the reading's values, and a transit's those of its two planets and aspect with its orb and strength. `lib/glossary.ts` stays the single source of what terms mean: the aspects, angles, nodes and houses sections list their terms with the glossary's definitions, and `lib/explain-copy.ts` holds only the framing (what the section shows, how its parts fit together, articles and labels), in English and Spanish, worded for the reader ("your", tú) or neutrally for someone else's details (`ForSelfContext`). For someone else's details, glossary texts that address the reader use a neutral wording kept next to them in `lib/glossary.ts` (`define(term, language, forSelf)`, `whyItMatters`); the glossary page keeps the usual texts. Sections that depend on a missing birth time (the natal Moon, and lists that include it) add a note matching the ≈ marks, linked to **Birth time accuracy**.

Below the static text, each section has a short Gemini paragraph on **what it may mean for this person** ("for you", or "for this person" for someone else's details), with a one-line note that it's written by AI with Google Gemini (`components/ExplainSection.tsx`, which fills `ExplainThis`'s `children` slot). It loads the first time the reader opens that section, in the language on screen, so a reading costs one model call per section opened and none for closed ones: `POST /api/explain` with the birth details, the chart settings, the language, whose details these are (`forSelf`) and the section's name (`{ kind: "transit", id }`, `{ kind: "planet", planet }`, `natalPositions`, `wheel`, `nodes`, `angles`, `houses` or `aspects`; zod schema in `lib/explanations.ts`). The server validates the details like the summaries, recomputes today's transits or the chart itself and builds the section from them (`lib/explain-sections.ts`, shared with the pages), so the prompt holds only computed facts plus the section's static explanation, i.e. the glossary's definitions; it asks for 2-3 sentences that name no placement outside those facts (`lib/explain-ai.ts`). A section the reading doesn't have answers `404`. Loading shows a short skeleton in a polite live region; a failure (no key, quota, timeout) shows a message with **Try again** and is never retried on its own. The route has the same per-client limits and instance-wide Gemini caps as the summaries, and its own cache (2,000 entries): keyed by birth details, language, wording, the section and its data, plus the UTC day for today's sections (until the end of that day, at most 3 h, ignoring the orb as the day summary does) or the house system and node type for the chart's (24 h). On the page, paragraphs are kept per section and language (`components/ExplanationsProvider.tsx`), so closing and reopening, or switching language back, asks for nothing; a section that is open when the language changes loads its paragraph in the new language. New details start over; on Birth chart, so do new chart settings or wording. On Transits, a paragraph already loaded stays when the results get linked to a saved person, so it isn't dropped from a reading already saved.

Paragraphs opened on today's transits (the transit cards and the natal positions) are saved with the reading, per section and language (`explanations` in the journal snapshot, `lib/journal.ts`), including ones opened after saving. The journal, and today's reading already saved, show the saved ones and never call Gemini; a section opened there without one shows only its static text, as a saved reading shows only the summary it was saved with. The birth chart isn't saved to the journal, so its paragraphs aren't either.

**Privacy**: as with the summaries, only the section's computed facts (planets, signs, houses, aspects and orbs, never names, places or birth details) and its static text are sent to Google Gemini, and each paragraph says it was generated with Gemini.

---

## Getting started

Phase supports English and Spanish. The first page uses the browser’s preferred supported language, and the footer switcher saves the choice in a cookie for future visits. A choice made before Phase switched to cookies takes effect after the first page loads and is then remembered for future visits. Place searches request names in the chosen language when available; saved place names keep the text originally selected. Place results, both Gemini summary routes and the explanations cache English and Spanish results separately.

### Prerequisites

- Node.js 26 (see `.nvmrc`)
- npm

### Install and run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Optionally copy `.env.example` to `.env.local` and fill it in:

   | Variable                               | Required | Purpose                                                                    |
   | -------------------------------------- | -------- | -------------------------------------------------------------------------- |
   | `GEMINI_API_KEY`                       | no       | Plain-words summaries (see above); without it their buttons aren't offered |
   | `NEXT_PUBLIC_SUPABASE_URL`             | no       | Supabase project URL, for accounts, My journal and My data (see below)     |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | no       | Supabase publishable key (`sb_publishable_…`), with the URL above          |

   | `RESEND_API_KEY` | no | [Resend](https://resend.com) API key for the feedback form (`/feedback`), used with `FEEDBACK_TO_EMAIL` |
   | `FEEDBACK_TO_EMAIL` | no | Inbox that receives the feedback emails (subject `[Phase] <type>`); without it or the key, the form answers `503` |

   `npm run build` and the rest of the app work with none of these set.

3. Start the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

4. For a production build: `npm run build`, then `npm start`.

### Enable accounts (optional)

Add the Supabase project URL and **publishable key** (`sb_publishable_…`) to `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. A dedicated project gives Phase its own user list; using Veyra’s project lets the same accounts sign in to both apps. Use the same variable names in the deployment and rebuild after changing them. Other key formats, including secret and service-role keys, are rejected at build time. Without both variables, the calculator still works and the sign-in button is hidden. Use HTTPS on shared deployments; plain HTTP auth cookies are allowed only on local loopback addresses.

In the configured Supabase project, leave email confirmation enabled and enable the [Google provider](https://supabase.com/docs/guides/auth/social-login/auth-google). In Supabase Auth URL Configuration, add `<origin>/auth/callback**` to the Redirect URLs for each origin that needs sign-in, including previews (for example `http://localhost:3000/auth/callback**`, `https://phase-sandy.vercel.app/auth/callback**`, and `https://phase-*-<vercel-team>.vercel.app/auth/callback**` for Vercel previews). The trailing `**` is required: the callback carries the page to return to as `?next=…`, and Supabase compares the query string too, so an exact `/auth/callback` entry no longer matches and Supabase falls back to the Site URL. For a dedicated project, set the Site URL to the deployed Phase origin. In Google, use the Supabase callback URL shown by the provider configuration. Use the default signup confirmation link, and open it in the browser that created the account so the PKCE verifier cookie is available. If you use Supabase’s built-in email service, check its delivery restrictions before testing with other addresses.

Every page has **Sign in** at the top right; once signed in it becomes an **Account** menu with the reader's email, **My journal**, **My data** and **Sign out**. Verify email sign-up and confirmation, email sign-in, Google sign-in, and sign-out. Google sign-in and the email confirmation link return the reader to the page they were on (path and query only; the callback accepts nothing but same-origin paths and otherwise goes home). The calculators stay accessible as a guest. Supabase stores email addresses for accounts.

For **Forgot password?**, add the exact `/auth/recovery` URL for each Phase origin to the same Supabase Auth redirect allowlist (for example `http://localhost:3000/auth/recovery` and `https://phase-sandy.vercel.app/auth/recovery`). Keep the default **Reset Password** email link (`{{ .ConfirmationURL }}`) so Supabase verifies the link and returns a PKCE code. Check that the configured email service can send to the intended recipients, and disable link rewriting in custom SMTP. The reader must open the latest link in the same browser and on the same Phase origin that requested it. The reset page uses a separate, short-lived session and doesn't sign the reader in to Phase. No new environment variables or migrations are required. After configuring a deployment, use an authorized test mailbox to check delivery, password replacement, and sign-in with the new password.

### Enable My journal and My data

Schema changes live in [`supabase/migrations/`](supabase/migrations/) and are applied with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), which records which ones have run. Once per machine, in a terminal:

```bash
supabase login
supabase link --project-ref <phase-project-ref>   # asks for the database password
```

Then, before deploying a change that needs new tables:

```bash
supabase db push --remote --dry-run   # review what would run
supabase db push --remote
```

Don't paste migrations into the SQL Editor: the CLI wouldn't know they ran. The current migrations are:

1. `20261204000000_phase_saved_readings.sql` — the `phase_saved_readings` table.
2. `20261204010000_phase_profiles.sql` — the `phase_profiles` table and the `phase_delete_my_data()` function.
3. `20261204020000_phase_profiles_integrity.sql` — one saved person per name, longer place names, and unlinking readings when a person's birth details change.
4. `20261208000000_phase_row_limits.sql` — at most 500 saved readings and 100 saved people per account.

Row-level security restricts every row to the account that owns it. `phase_delete_my_data()` runs as the caller (`security invoker`), so it can only delete the caller's own rows.

Texts are worded for the reader ("your transits", "Show my birth chart") or, for someone else's details, neutrally ("Transits for today", "Show birth chart"); the form follows whose details are being entered, the results and journal readings whose they are (`components/ForSelf.tsx`). In the form, signed-in readers have, after the birth fields, **Whose birth details?** (**Mine**, preselected, or **Someone else's**; asked only until their own details are saved; for **Someone else's**, a **Saved person** picker of the other saved people, if any). Once their own details are saved, a single **Whose birth details?** picker lists them, the other saved people and **Someone else…** (the default), and an optional **Name** for someone new. With **Mine**, the form always saves the details when the form is submitted (as "Me" if no name is given), with a note on what's stored and why. For **Someone else's**, a **Keep these birth details for next time** checkbox shows instead; ticking it shows the same note, makes the name required, and saves the details on submit. With a saved person picked in the form, the checkbox reads **Update … saved details** instead. The result of the save appears as one line above the results. Once their own details are saved, **Transits** and **Birth chart** skip the form and open straight on their own results. If that person already has a reading saved today for their current details, it's shown as saved, with a link to it in the journal (and the summary it was saved with, while summaries are shown), instead of being recalculated. A dropdown next to the birth details switches whose results are shown: picking a saved person shows theirs straight away, and **Someone else…** leads to an empty form with an optional **Name** (which labels the results; results are linked to a saved person only if the name matches too, since two people can share birth details). The page waits up to 5 s for sign-in and saved people to decide; after that the form shows, and nothing replaces it automatically. **My data** (Account menu, `/my-data`) lists what's stored, lets them edit (**Edit**: name, birth date, time or no time, and place, in the birth form, in a dialog; as soon as the date, time or place changes, a note above Save says that readings saved for the old details will stay in the journal without the person's name, since saving unlinks them) or delete a single person, and **Delete my data** removes all saved people and journal readings while keeping the sign-in.

If a person's previously saved birth date falls outside the supported range, opening their details takes the reader to the prefilled form to correct it. They can apply the correction with **Update … saved details**. Existing journal snapshots stay readable.

Signed-in readers can choose **Save reading** on their transit results, then reopen or delete the snapshot in **My journal**: each row of the list has a delete action, and the reading's page has **Delete reading**; both ask first in an in-page dialog, since deleting can't be undone. Deleting from the list keeps the page full (the next reading moves up) and goes back a page when one empties. It includes the calculated transits and natal positions, plus the Gemini summary if the reader asked for one and it was on screen, in the current language, when they saved. The journal shows a reading's saved summary as it was. A reading doesn't store birth dates, times, places or names; newer readings keep a short fingerprint of the date, time and coordinates (a 53-bit hash, to recognise the same details), which can't be read back but, like any hash, could be matched against guessed details. Its natal positions can reveal the birth date (and narrow the time), so deleting a person doesn't remove what their readings imply; deleting the readings, or **Delete my data**, does. When its details match a saved person, it links to that person by id, so the journal shows their name; deleting the person, or changing their birth details, removes the link. Reopening a reading does not recalculate it or call Gemini.

---

## Project structure

```
phase/
├── app/
│   ├── layout.tsx              # Root layout, metadata, language provider, global styles
│   ├── page.tsx                # Home page — hero, "See my transits" / "See my birth chart"
│   ├── globals.css             # Tailwind, shared UI theme and Phase-specific styles
│   ├── error.tsx               # Error page with "Try again" and a link home
│   ├── not-found.tsx           # 404 page
│   ├── opengraph-image.tsx     # Social preview image
│   ├── robots.txt              # Keeps crawlers out of /api/, /auth/ and /feedback
│   ├── language-action.ts      # Server action that saves the language cookie
│   ├── (readings)/
│   │   ├── layout.tsx          # Keeps TransitsView mounted across /transits and /chart; checks Gemini
│   │   ├── transits/page.tsx   # Today's transits (view chosen from the path)
│   │   └── chart/page.tsx      # Birth chart
│   ├── journal/
│   │   ├── page.tsx            # My journal: saved readings, newest first
│   │   └── [id]/page.tsx       # One saved reading, as it was saved
│   ├── my-data/
│   │   └── page.tsx            # My data: what's stored, saved people, Delete my data
│   ├── glossary/page.tsx       # Glossary of astrology terms, grouped and searchable
│   ├── feedback/page.tsx       # Feedback form (bug, idea or general), emailed through Resend
│   ├── account/page.tsx        # Old account URL; redirects home (keeping ?auth_error=1)
│   ├── auth/
│   │   ├── callback/           # Supabase sign-in callback (Google and email confirmation)
│   │   └── recovery/           # Password reset: send the link, reset/ page, update/ handler
│   └── api/
│       ├── birth-details/
│       │   └── route.ts        # POST /api/birth-details — validates details before results or a save
│       ├── chart/
│       │   ├── route.ts        # POST /api/chart — natal chart for the submitted birth details
│       │   └── summary/
│       │       └── route.ts    # POST /api/chart/summary — on-demand Gemini summary of the chart
│       ├── explain/
│       │   └── route.ts        # POST /api/explain — on-open Gemini paragraph for one "Explain this" section
│       ├── geocode/
│       │   └── route.ts        # GET /api/geocode — cached, rate-limited Nominatim proxy
│       ├── summary/
│       │   └── route.ts        # POST /api/summary — on-demand, cached, rate-limited Gemini summary of today's transits
│       └── transits/
│           └── route.ts        # POST /api/transits — validates input, calls transit service
│
├── components/
│   ├── TransitsView.tsx        # Form + results for /transits and /chart; cleared on sign-out
│   ├── TransitReading.tsx      # Transit list and natal positions, shared with saved readings
│   ├── SiteHeader.tsx          # Inner pages' header: Transits, Birth chart, account menu
│   ├── AccountMenu.tsx         # Sign in dialog, or Account menu (journal, My data, sign out)
│   ├── ProfileFields.tsx       # Saved-people picker, results' person dropdown, Save details card
│   ├── SaveReading.tsx         # "Save reading" to the journal, kept in step after saving
│   ├── JournalView.tsx         # My journal list and saved reading view
│   ├── DeleteReadingDialog.tsx # Confirms deleting a saved reading (list and reading page)
│   ├── MyDataView.tsx          # My data: stored data, edit/delete people, Delete my data
│   ├── EditPersonDialog.tsx    # My data: edit a saved person (name and birth details)
│   ├── useAuthUser.ts          # Signed-in user, for display only (RLS authorizes data)
│   ├── useProfiles.ts          # The signed-in user's saved people
│   ├── NatalChartView.tsx      # Birth chart view: wheel, planets, angles, houses, aspects
│   ├── ChartWheel.tsx          # Decorative SVG chart wheel
│   ├── BirthForm.tsx           # Birth date, optional time and place
│   ├── PlaceSearch.tsx         # Place search with an accessible result listbox
│   ├── TransitCard.tsx         # Individual transit display card with term explanations
│   ├── SummaryCard.tsx         # Plain-words summary card
│   ├── SummaryOnRequest.tsx    # Summary button, loading, failure and Try again
│   ├── ExplainThis.tsx         # "Explain this" disclosure for a section, with a slot below its static text
│   ├── ExplainSection.tsx      # ExplainThis plus its AI paragraph, loaded on first open
│   ├── ExplanationsProvider.tsx # Loads and keeps the AI paragraphs, per section and language
│   ├── HowToRead.tsx           # Collapsible guide to reading the results
│   ├── GlossaryView.tsx        # Glossary page: search, groups and one entry per term
│   ├── GlossaryLink.tsx        # Deep link to a glossary term, in a new tab
│   ├── ForSelf.tsx             # "You" or neutral wording, by whose details are shown
│   ├── LanguageProvider.tsx    # Current language and locale for client components
│   ├── ResetPassword.tsx       # New-password form for /auth/recovery/reset
│   └── LoadingSpinner.tsx      # Animated loading indicator
│
├── lib/
│   ├── validation.ts           # Pure request validation for /api/transits and /api/summary
│   ├── birth-date.ts           # Supported birth date range
│   ├── gemini.ts               # Gemini client, instance-wide call caps, timeout and quota errors
│   ├── schemas.ts              # Zod schemas for the model's summary and explanation output
│   ├── summary.ts              # Summary prompt built from server-computed transits
│   ├── glossary.ts             # Every term: group, EN/ES name, definition, why it matters, where in Phase; anchors and search
│   ├── glossary-copy.ts        # Glossary page copy
│   ├── feedback-copy.ts        # Feedback page copy
│   ├── feedback-email.ts       # Builds and sends the feedback email (Resend), with the safe Reply-To check
│   ├── explain.ts              # "Explain this" text for each section, built from the data and the glossary
│   ├── explain-copy.ts         # "Explain this" framing copy (EN/ES, "you" or neutral)
│   ├── explain-sections.ts     # Each section's data, built from transits or the chart (pages and API)
│   ├── explanations.ts         # AI paragraphs: request schema, section keys, saved shape
│   ├── explain-ai.ts           # AI paragraph prompt, facts, cache key and generation
│   ├── translations.ts         # User-facing strings for the readings, summary, glossary and guide
│   ├── page-copy.ts            # Home, form, error pages and sign names (EN/ES)
│   ├── auth-copy.ts            # Sign-in and password reset copy
│   ├── journal-copy.ts         # My journal and Save reading copy
│   ├── profiles-copy.ts        # Saved people and My data copy
│   ├── language.ts             # Language type and cookie name (client-safe)
│   ├── request-language.ts     # Language for a server request (cookie, then Accept-Language)
│   ├── page-metadata.ts        # Localized titles and social metadata
│   ├── rate-limit.ts           # In-memory cache, rate limiters and client IP helper for API routes
│   ├── summary-http.ts         # Responses shared by the two summary routes
│   ├── security-headers.ts     # CSP and security headers, set for every route in next.config.ts
│   ├── symbols.ts              # Planet, sign and aspect glyphs and colours
│   ├── zodiac.ts               # Sign order (client-safe)
│   ├── profiles.ts             # Saved people: row schema, form ↔ row mapping, matching, labels
│   ├── journal.ts              # Saved reading snapshot schema (no raw birth details), journal paging after a delete
│   ├── reading-history.ts      # In-memory readings for browser Back and Forward
│   ├── leave-guard.ts          # Asks to save before leaving an unsaved reading
│   ├── reading-request.ts      # Browser timeout for transit and chart requests
│   ├── uuid.ts                 # v4 UUIDs that work outside secure contexts
│   ├── supabase/               # Supabase config, browser client, cookie options and password recovery
│   ├── natal/
│   │   ├── chart.ts              # Natal chart: planets, retrograde, houses, aspects
│   │   ├── houses.ts             # Sidereal time, ASC/MC and cusps for every house system
│   │   ├── nodes.ts              # True and mean lunar nodes
│   │   ├── orbs.ts               # Natal aspect and node orbs
│   │   ├── view.ts               # Chart as shown for the selected settings (client-safe)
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
│       ├── interpretations.ts    # Text generator for transit descriptions
│       ├── spanish.ts            # Spanish transit descriptions
│       └── format.ts             # Transit degree formatting
│
├── e2e/
│   ├── home.spec.ts            # Guest home page, English and Spanish
│   ├── readings.spec.ts        # Guest transits and chart: results, failures, timeouts, date range
│   ├── warmup.setup.ts         # Compiles pages and APIs before the tests
│   ├── fixtures/providers.ts   # Stubs place search and the summary routes
│   ├── pages/readings.ts       # Shared form interactions
│   ├── pages/account.ts        # Sign-in, account menu and signed-in readings interactions
│   └── signed-in/              # Signed-in flows against the local Supabase (playwright.auth.config.ts)
│
├── docs/                       # Codebase audit and QA reports
│
├── supabase/
│   ├── config.jsonc            # Local Supabase for the database and signed-in browser tests
│   ├── migrations/             # Tables, row-level security and functions; apply with `supabase db push`
│   └── tests/                  # pgTAP tests of row-level security, constraints and functions
│
└── types/
    └── index.ts                # Shared TypeScript types (BirthData, Transit, etc.)
```

### Key design decisions

- **Transit service is isolated**: the `lib/transits/` layer has a clean interface (`fetchTransits(birthData)`) that the API route calls. Swapping in a different provider (e.g. an external API) requires changing only `lib/transits/index.ts`.
- **Shared UI with Veyra**: `@josefinaestevez/ui` provides the `arcana` tokens and reusable components. `next/font` still supplies Cormorant and Inter through the font variables in `app/layout.tsx`.
- **Server-side calculation**: the ephemeris runs in the API route, not in the browser bundle. This keeps client JS small and makes the calculation layer easy to replace.
- **Optional accounts**: signed-in users can explicitly save their own birth details, other people's, and transit readings. Nothing is saved without ticking or pressing save, and **Delete my data** removes all of it. The in-memory summary caches described above are independent of the journal.
- **Fallback provider**: if the real calculation fails, a mock result is returned with `provider: "mock"` and clearly labeled as sample data.
- **Consistent ephemeris frame**: every body's longitude is apparent geocentric, relative to the true ecliptic and equinox of date. Transit readings show whole degrees within each sign (0°–29°), including when reopened from the journal.
- **Security headers**: every response gets a Content-Security-Policy, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin` (`lib/security-headers.ts`, set in `next.config.ts`). The CSP is same-origin apart from the Supabase origin taken from `NEXT_PUBLIC_SUPABASE_URL`. It allows inline scripts, because Next.js inlines its own, rather than using per-request nonces. `upgrade-insecure-requests` is only sent on Vercel production and preview deployments, so a local `npm start` over HTTP keeps working. Only previews allow the Vercel Toolbar. The policy is fixed at build time, like the `NEXT_PUBLIC_` variables.
- **Nominatim etiquette**: place lookup is an explicit search (no search-as-you-type), results are cached for 24 h, upstream calls are spaced at least 1 s apart and each client is limited to 10 searches per minute. Limits are in-memory, so they are best-effort per server instance.

---

## Upgrading the transit provider

To replace the ephemeris provider with an external API:

1. Create a new file in `lib/transits/`, e.g. `api-provider.ts`, implementing the same signature:
   ```ts
   export async function getTransitsFromAPI(birthData: BirthData, today: Date): Promise<TransitResult>;
   ```
2. Update `lib/transits/index.ts` to call your new provider instead of `getTransits`.

No changes needed in the API route, components, or types.

---

## What's next (beyond MVP)

Not built yet (open issues in brackets):

- Plain-words explanations on request, for the whole reading and each section (#23)
- Upcoming transits (next 30 days)
- Saving a birth chart to revisit it (today only transit readings are saved; the chart is recalculated from saved birth details)
- A per-person birth chart route (today `/chart` shows whoever is selected)
- Other points in the birth chart (Chiron, Part of Fortune, Vertex)
- Solar return chart (#17), compared with the birth chart (#22)
- Compatibility between two birth charts (synastry) (#21)
- A tone of voice aligned with Veyra (#18)
- Editing saved people's birth details in My data (#16) and deleting readings from the journal list (#24)
- A Phase favicon and app icon (#46)

---

## Tests

Unit tests use [Vitest](https://vitest.dev/) and cover the pure logic in `lib/`: aspect math, UTC offsets, local time → UTC conversion across DST transitions, request validation, a known-date ephemeris check (the Sun at 0° at the March 2024 equinox), summary request validation, prompt building, caching, call caps, the overall deadline, transient-error retries, timeouts and quota handling with a stubbed Gemini client, tolerance of the summary output schema, and the glossary (every term in both languages, unique anchors, valid groups, names matching the rest of the app, search). API route tests include a fixed-clock `POST /api/transits` success case, and `app/api/error-format.test.ts` checks the error responses of every route under `app/api/` against the shared format (it fails when a new route isn't listed).

Birth chart tests (`lib/natal/`) cover house maths (cusp order, polar fallback, house lookup), glyph spreading, formatting, retrograde detection and natal aspects, plus four reference charts compared with Swiss Ephemeris 3.00 output from Astrodienst's public [swetest page](https://www.astro.com/swisseph/swetest.htm): Albert Einstein (Astrodatabank AA birth data), a Berlin birth on the 1990 spring-forward day (through the DST-aware timezone conversion), Buenos Aires (southern hemisphere) and Tromsø (69°N, Placidus/Koch fallback). Each is checked for planets, both nodes, the angles and all six house systems. Tolerances are 0.01° for planets and nodes and 0.002° (7″) for angles and cusps; observed differences are at most 11″, 8″ and 0.3″.

```bash
npm test
npm run test:coverage
```

`npm run test:coverage` measures `lib/` and `app/api/` with the V8 provider, prints a text report and writes `coverage/coverage-summary.json`. It fails if `lib/` line coverage drops below the minimum in `vitest.config.mts`; raise that minimum over time. `app/api/` is reported only, with no minimum. When coverage was added (December 2026), `lib/` lines were at 88%.

Playwright smoke tests (`e2e/`) run the English and Spanish guest flows in Chromium against a dedicated Next.js dev server on port 3100: the home page and, on Transits and Birth chart, results, a transits failure with retry, request timeouts and out-of-range birth dates, the glossary (search, no results, a deep link, links from results) and the feedback form (footer link, sending, failure; `/api/feedback` is always stubbed, so no email is sent). `e2e/accessibility.spec.ts` runs [axe](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright) on the home page, the Transits and Birth chart forms and results, My journal, My data (signed out), the glossary and the feedback form in both languages, checks each page's localized heading, and fails on serious or critical violations. `e2e/explain.spec.ts` checks that the overview buttons call the summary routes only after a press (and the failure with **Try again**), that **Explain this** opens and closes in both languages, and that its AI paragraph is requested once per section, only when opened, never again on reopening, in the language on screen, with **Try again** after a failure. Place search, Gemini summary and explanation requests are stubbed in the browser; birth chart and transit calculations use the real API routes. No account or API keys are needed: the test servers get a placeholder `GEMINI_API_KEY` (`e2e/fixtures/summary-key.ts`) only so the summary buttons show; no request reaches Gemini.

```bash
npx playwright install --only-shell chromium
npm run test:e2e
```

For a failed run, open the retained trace with `npx playwright show-trace <path-to-trace.zip>`. Local traces are in `test-results/`; CI uploads them as `playwright-traces`.

Signed-in browser tests (`e2e/signed-in/`, config in `playwright.auth.config.ts`) run against the local Supabase stack and their own dev server on port 3101, so the guest suite above stays independent of Supabase. They cover, in English: **Mine** / **Someone else's**, **Keep these birth details** and **Update … saved details**; switching person with **Show** in the results bar, and **Change details**; **Save reading**, then opening and deleting it in the journal, and saving one with the day summary shown, or with explanations opened (before and after saving), which the journal then shows without a request; the leave dialogs on Transits and Birth chart (Save, Don't save, Cancel); sign-out, here and in another tab, clearing the page and the session; and **Delete my data**. Each test also checks the rows in the database, through the service role. Regression tests check that a new person with the same birth details as "me" but another name isn't labelled as you, and that results calculated before signing out don't come back after signing in again. Each Playwright worker creates its own confirmed test accounts with the local auth admin API, clears their rows before every test and deletes them at the end. The URL and keys are read from `supabase status`, and only a loopback URL is accepted. Place search and summaries are stubbed as in the guest suite.

```bash
npm run supabase:start   # local Postgres, auth and API (port 25431), with supabase/migrations applied
npm run test:e2e:auth
supabase stop            # when done
```

`npm run supabase:start` is `supabase start` without the services Phase doesn't use (Studio, storage, realtime, email testing and others). Run the two Playwright suites one after the other rather than at once: both start `next dev` in the same folder.

Database tests (`supabase/tests/`, [pgTAP](https://pgtap.org/)) run the migrations in a local Supabase Postgres and check, with two test accounts, that one account can't read, add, edit or delete the other's saved people or readings (including through an upsert on another account's reading id or a link to another account's person), that a visitor who isn't signed in is refused, that every policy is limited to the caller's own rows, that `phase_delete_my_data()` removes only the caller's people and readings and keeps the account, that a second "me" or a duplicate name (ignoring case and surrounding spaces) is rejected, and that changing any birth detail unlinks a person's readings while renaming doesn't. They need [Docker](https://docs.docker.com/get-docker/) and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) v3 (CI pins 3.5.0 in `ci.yml`); no account, link or keys. Each test file runs in a transaction that is rolled back.

```bash
supabase db start     # local Postgres on port 25432, with supabase/migrations applied
npm run test:db       # supabase test db
supabase stop         # when done
```

After adding or changing a migration, run `supabase db reset` to rebuild the local database from `supabase/migrations/`. These commands only touch the local database, never the linked project. `supabase/config.jsonc` is for the local stack only (database tests and signed-in browser tests): don't run `supabase config push`, which would apply it (and the CLI defaults for everything it leaves out) to the hosted project.

---

## CI

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, type check, Vitest with coverage, a production build, the Playwright smoke tests, the database tests and the signed-in browser tests (each in a local Supabase started in its job, no secrets) on pushes to `main` and on pull requests. The coverage summary is shown as a table in each run's job summary, and the job fails if `lib/` line coverage drops below the minimum.

```bash
npm run lint
npx tsc --noEmit
npm run test:coverage
npm run build
npm run test:db   # after supabase db start
npm run test:e2e:auth   # after npm run supabase:start
```

---

## License

[MIT](LICENSE) © 2026 Josefina Estevez
