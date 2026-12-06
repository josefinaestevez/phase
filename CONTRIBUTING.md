# Contributing

Thanks for your interest in Phase. Issues and pull requests are welcome.

## Setup

```bash
npm install
cp .env.example .env   # all variables are optional
npm run dev            # http://localhost:3000
```

Without `GEMINI_API_KEY` the on-request summaries are hidden; without the Supabase variables the account features are hidden.

## Before opening a pull request

```bash
npm run lint
npm run typecheck
npm run format:check  # Prettier; npm run format fixes
npm test
npm run build
```

Browser tests (`npm run test:e2e`) and database tests (`npm run test:db`) run in CI; see `README.md` for how to run them locally.

## Conventions

- Imports use the `@/` alias.
- User-facing strings go through `lib/translations.ts` or the copy modules, in English and Spanish.
- Styling uses Tailwind utility classes with `arcana-*` tokens.
- Add or update tests next to the code you change (`*.test.ts`, `e2e/*.spec.ts`, `supabase/tests/*.test.sql`).
- Database changes are migrations in `supabase/migrations/`, never edits in the SQL Editor.
- Pull requests are squash-merged. Write the PR title as a conventional commit in the imperative (`feat: add glossary page`, `fix: ...`, `chore: ...`, `ci: ...`, `docs: ...`); it becomes the commit message.

## License

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
