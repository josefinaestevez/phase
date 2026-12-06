# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**.

Include what you found, how to reproduce it and what it could affect. You can expect a first reply within a few days.

## Scope

- The Phase web app and its API routes
- The Supabase schema, row-level security policies and functions in `supabase/migrations/`

## Secrets

Never commit real keys. `.env` is ignored; `.env.example` lists the variables. If you find a credential in this repository's history, please report it as above.
