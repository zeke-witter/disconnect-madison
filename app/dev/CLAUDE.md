# app/dev/ — Dev/Staging Management Page

## Purpose

Internal management dashboard for local dev and staging environments. **Never shown in production** — delete buttons and destructive actions no-op when `process.env.VERCEL_ENV` is set.

Route is auth-gated by `middleware.ts`. Requires an active Supabase session.

## What It Does

- Lists all pledges with email, type, confirmation status, created date; delete individual pledges (no "delete all" button for pledges, unlike the other two sections)
- Lists all news articles; delete individual articles or wipe all articles
- Lists all event registrations across all events; delete individual registrations or wipe all registrations

## Server Actions Used

All called from `lib/actions.ts`. Delete actions check `if (process.env.VERCEL_ENV) return;` to no-op in production:
- `getAllPledgesAction()` / `deletePledgeAction(formData)`
- `getAllNewsArticlesAction()` / `deleteNewsArticleAction(formData)` / `deleteAllNewsArticlesAction()`
- `getAllEventRegistrationsAction()` / `deleteEventRegistrationAction(formData)` / `deleteAllEventRegistrationsAction()`

## Notes

- `canDelete = !process.env.VERCEL_ENV`, checked in the page component before rendering any delete button (belt-and-suspenders on top of the server-side no-op)
- `LogoutButton` is shown here for admins to sign out
- No dark mode toggle or theme override exists anywhere in the app (light-only theme, see root `CLAUDE.md`)
