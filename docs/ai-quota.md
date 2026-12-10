# Gemini quota and key runbook

The app's caps (per client in each AI route; 8 model calls a minute and 200 a day in `lib/gemini.ts`) are best effort: per-IP limits do not stop a caller with many addresses, and without the shared store each serverless instance counts on its own. The only hard limit on spend or abuse is the one on the Google project that owns `GEMINI_API_KEY`.

## Shared limits

The Gemini cap and the per-IP limits on `/api/summary`, `/api/chart/summary`, `/api/solar-return/summary`, `/api/explain`, `/api/geocode`, `/api/feedback` and the password-reset form are counted in Upstash Redis (`lib/shared-limit.ts`, the same approach as Veyra), so they hold across serverless instances. Keys are prefixed with `phase:` and `VERCEL_ENV`, so preview and local runs do not spend production's budget, and they can share a database with Veyra. IP addresses are stored only as keyed hashes, and every key expires with its window.

Without the store's env vars, or when it fails or takes more than 1 second, each instance counts in memory instead, so requests keep working but the limits are per instance. After 3 failures in a row the instance leaves the store alone for 30 seconds. Failures are logged as "Rate limit store unavailable", and a URL or token set without its partner as "Rate limit store half configured".

Each instance remembers a refusal until its retry time (up to 24 hours for the daily cap), so after deleting keys in Upstash to lift a block, redeploy too. The summary and explanation caches are still per instance.

**Setup:** in Vercel, add the Upstash for Redis integration (Marketplace, free plan) to the project and redeploy. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Outside Vercel, set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

## Current setup

Checked 2026-12-09 in AI Studio: the Phase prod and dev keys are on the free tier, so Google enforces the quota and nothing can be charged. Phase and Veyra use separate projects and keys.

Checked 2026-12-10 in Google Cloud: `phase-api-key-prod` and `phase-api-key-dev` are both restricted to the Gemini API (the Generative Language API).

Both keys are in the Google project `gen-lang-client-0138799102` (named "Phase"), so assume local testing uses the same quota as the live app. The other "Phase" project, `phase-516718`, holds the Google sign-in client, not the keys.

Re-check when a key or project changes, or billing is enabled.

- Keep the key in `.env.local` and the host's environment variables only, never in the repo.
- Restrict each key to the Generative Language API (Google Cloud → APIs & Services → Credentials), so a leaked key can't be used for anything else.

## If billing is ever enabled

Billing applies to the project, so the deployed key becomes billable without a redeploy. Do both before enabling it, or immediately after if the console only offers them then:

1. Set per-day request quotas on the Generative Language API (Google Cloud → IAM & Admin → Quotas), above real traffic. Cover every model the key can call, not only the one in `lib/gemini.ts`.
2. Set a budget alert (Billing → Budgets & alerts) at 50%, 90% and 100% of a small monthly amount. It only warns; the quotas are what stop spend.

## On a spike

Check the project's API metrics and Vercel's request logs for `/api/summary`, `/api/chart/summary`, `/api/solar-return/summary` and `/api/explain`. Compare a period the logs still cover. If the logs show "Rate limit store unavailable", the caps were counting per instance. One request can make two model calls (a retry), and both keys share the project, so filter Google's metrics by credential to tell prod from dev.

- **The traffic comes through these routes:** a new key won't help. Block the caller in Vercel's firewall, or switch the AI text off (below).
- **Google shows calls that neither the routes nor your own local testing account for:** treat the key they use as leaked.

On a billed project, also lower the daily quotas.

## On a leaked key

Replace only the leaked key: prod lives in Vercel, dev in `.env.local`.

1. **Revoke the old key** right away. AI text using it fails until the swap is done; the rest of the app keeps working.
2. **Create the replacement**, restricted as above.
3. **Swap it in.** For prod, set `GEMINI_API_KEY` in Vercel and redeploy. For dev, update `.env.local` and restart the dev server.

## Switching the AI text off

Remove `GEMINI_API_KEY` from Vercel and redeploy. Older and preview deployments keep the key they were built with, so for a complete shut-off revoke the key as well.
