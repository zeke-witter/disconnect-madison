# e2e/ — End-to-End Tests (Playwright)

## Framework

Playwright. Config at `playwright.config.ts` in project root.

Run: `npx playwright test`
Install browsers: `npx playwright install`

## Test Files

| File | Covers |
|---|---|
| `navigation.spec.ts` | A handful of routes (`/`, `/about`, `/learn`, `/sources`, `/pledge`, `/contact`) load without an HTTP error, plus 3 specific nav links (`/learn`, `/pledge`, `/about`) navigate correctly. No hamburger-menu or footer-link tests exist yet. |
| `forms.spec.ts` | Pledge form submission, contact form, validation |
| `auth.spec.ts` | `/add-news` redirects to `/login` when unauthenticated; `/login` renders email/password fields and a sign-in button. No test exercises an actual sign-in flow yet. |
| `quiz.spec.ts` | Quiz progression, scoring, result display |

## Running E2E Tests

E2E tests run against a live dev server. `playwright.config.ts` already configures `webServer` to auto-start `npm run dev` (reusing an already-running server outside CI) — you don't need to start it manually.

## Notes

- These tests exercise the full stack: UI, server actions, DB, email (Resend in test mode or stubbed)
- Turnstile is typically in test mode or bypassed in CI (check `playwright.config.ts` for env setup)
- Dev bypass tokens (`dev-reduce`, `dev-break`, etc.) can be used in tests to simulate pledge verification without going through email
