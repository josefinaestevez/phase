# Gemini quota and key runbook

The app's caps (per client in each AI route; 8 model calls a minute and 200 a day in `lib/gemini.ts`) live in memory, so each serverless instance counts on its own. They are best effort and do not stop a determined caller (#158). The only hard limit on spend or abuse is the one on the Google project that owns `GEMINI_API_KEY`.

## Current setup

Checked 2026-12-09 in AI Studio: the Phase prod and dev keys are on the free tier, so Google enforces the quota and nothing can be charged. Phase and Veyra use separate projects and keys.

Re-check when a key or project changes, or billing is enabled.

- Keep the key in `.env.local` and the host's environment variables only, never in the repo.
- Restrict each key to the Generative Language API (Google Cloud → APIs & Services → Credentials), so a leaked key can't be used for anything else.

## If billing is ever enabled

Do both before deploying with the billed key:

1. Set a per-day request quota on the Generative Language API (Google Cloud → IAM & Admin → Quotas), above real traffic.
2. Set a budget alert (Billing → Budgets & alerts) at 50%, 90% and 100% of a small monthly amount. It only warns; the quota is what stops spend.

## On a spike or a leaked key

1. **Create the replacement key**, restricted as above.
2. **Swap and redeploy.** Set it as `GEMINI_API_KEY` in Vercel and redeploy (the app caches its client). Update `.env.local` too.
3. **Revoke the old key.** For a leaked key, do this right away, even before step 2: AI text fails until the redeploy finishes, and the rest of the app keeps working.
4. **Find the cause.** Check the project's API metrics and Vercel's request logs for `/api/summary`, `/api/chart/summary`, `/api/solar-return/summary` and `/api/explain`.
5. **Tighten if needed.** On a billed project, lower the daily quota.

To switch the AI text off altogether, remove `GEMINI_API_KEY` from Vercel and redeploy.
