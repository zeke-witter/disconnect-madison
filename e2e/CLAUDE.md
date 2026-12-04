# e2e/ — End-to-End Tests (Playwright)

## Framework

Playwright. Config at `playwright.config.ts` in project root.

Run: `npx playwright test`
Install browsers: `npx playwright install`

## Test Files

| File | Covers |
|---|---|
| `navigation.spec.ts` | A handful of routes (`/`, `/about`, `/learn`, `/sources`, `/join`, `/contact`) load without an HTTP error; nav links to `/learn` and `/about`, plus the top-bar and hero CTAs, go to the right place; `/pledge` and `/verify` 308 to `/join`; key pages contain no links to `/pledge` or `/verify`. No hamburger-menu or footer-link tests exist yet. |
| `forms.spec.ts` | `/join` form (render, `source`, browser + server email validation, honeypot), embedded forms on `/events` and `/grow`, contact form rendering and query-param pre-fill |
| `auth.spec.ts` | `/add-news` redirects to `/login` when unauthenticated; `/login` renders email/password fields and a sign-in button. No test exercises an actual sign-in flow yet. |
| `quiz.spec.ts` | Quiz progression, scoring, result display |

## Running E2E Tests

E2E tests run against a live dev server. `playwright.config.ts` already configures `webServer` to auto-start `npm run dev` (reusing an already-running server outside CI) — you don't need to start it manually.

## Notes

- **Local dev uses the production Supabase project, Resend key and audience.** Nothing is stubbed. Any test that submits a form with valid data writes real rows and sends real email. Only exercise paths that return before a write or send (invalid input, honeypot), or stub them first.
- The `/contact form error state` block is `describe.skip`ped for exactly this reason: it submits the real form, which succeeds locally and emails `CONTACT_EMAIL`.
- In dev, Next.js renders an "Open Next.js Dev Tools" button, so match buttons named "Next" with `exact: true`.
