# tests/ — Unit Tests (Vitest)

## Framework

Vitest. Config at `vitest.config.ts` in project root.

Run: `npm test`

## Test Files

| File | Covers |
|---|---|
| `actions.test.ts` | Server action logic: mailing-list sign-up, contact form, news articles, audience reconcile |
| `middleware.test.ts` | Auth middleware route protection logic |
| `quiz.test.ts` | `getLevel()` scoring thresholds, question data shape |
| `setup.ts` | Global test setup (mocks, env vars, etc.) |

## Conventions

- Tests live in `tests/` (not colocated with source)
- Import from `@/*` using the project path alias
- Supabase and Resend should be mocked in unit tests (see `setup.ts`)
- Quiz logic tests are pure (no mocks needed — `lib/quiz.ts` has no side effects)

## Key Assertions to Cover

- `getLevel(score)`: verify boundary values (7→low, 8→medium, 17→medium, 18→high)
- `subscribeToNewsletterAction`: honeypot returns fake success with no DB/Resend calls; missing/invalid email rejected; email trimmed and lowercased; `source` sanitised (falls back to `'website'`); a new address gets the Resend contact plus exactly one welcome email with no unsubscribe merge tag; a duplicate (`23505`) is success with no Resend calls; other DB errors fail; Resend failures are non-fatal
- `reconcileNewsletterAudienceAction`: reads only `newsletter_subscribers` (never `pledges`), removes strays, backfills missing, fails without touching Resend if the query errors
- Middleware: unprotected routes pass through, protected routes redirect when no session
