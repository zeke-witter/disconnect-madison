# app/events/ — Public Events Pages + Admin Event/Email Flows

## Routes

```
events/
  page.tsx              → /events               (public event list)
  [id]/
    page.tsx            → /events/:id           (public event detail)
    RegisterForm.tsx     — registration form (client), rendered when registration_required
  cancel/
    page.tsx             → /events/cancel        (token-based self-service cancellation)
  add/
    page.tsx             → /events/add           (admin editor, auth-gated)
    EventsManager.tsx     — create/edit/delete/publish + "Message registrants" (client)
  email/
    page.tsx             → /events/email         (admin: view/edit/send/delete announcement drafts, auth-gated)
    EmailManager.tsx      — drafts list (client)
    DraftEditor.tsx       — subject/preview-text/markdown-body/CTA editor with live preview (client)
    preview/
      page.tsx           → /events/email/preview (admin: preview/test-send the base template for any event, auth-gated)
      SendTestEmailForm.tsx — test-send form (client)
```

## Data Source

All data comes from the `events` Supabase table via server actions in `lib/actions.ts`:
- `getPublishedEventsAction()` — used on the list page
- `getPublishedEventAction(id)` — used on the detail page

Only events with `published = true` are shown. Drafts are invisible to the public.

## Date Display

Times are stored as PostgreSQL `timestamp` (no timezone) and entered by the admin in Central Time. The `formatEventDateRange()` helper in each page file formats them for display, appending "CT". It parses the date string manually (without `new Date()`) to avoid timezone issues during server-side rendering.

Times are lowercase (`4pm`, not `4:00 PM`) and drop the `:00` for on-the-hour times (`4:30pm` is kept as-is). The day is only stated once unless the event spans multiple days:

```
"2026-05-10T19:00:00" (no end_date) → "Sunday, May 10, 2026 at 7pm CT"
"2026-07-20T16:00:00" – "2026-07-20T19:00:00" (same day) → "Monday, July 20, 2026 at 4pm - 7pm CT"
"2026-07-20T16:00:00" – "2026-07-21T09:00:00" (multi-day) → "Monday, July 20, 2026 at 4pm - Tuesday, July 21, 2026 at 9am CT"
```

Do not use `new Date(dateStr)` directly on these strings — it will be interpreted as UTC by Node.js.

## Description Rendering

Event descriptions are stored as Markdown. On the detail page, `marked.parse()` converts them to HTML, which is rendered via `dangerouslySetInnerHTML`. This is safe because only the authenticated admin can write event descriptions.

`marked` is configured with `{ breaks: true, gfm: true }` (GitHub-flavored Markdown, newlines become `<br>`).

## Upcoming vs Past Logic

The list page splits events into "Upcoming" and "Past" sections by comparing each event's date (end of day) to the current time. Past events are shown in reverse chronological order, dimmed.

## Event Cards

The `EventCard` component (defined inline in `page.tsx`) strips markdown from the description for the preview snippet using a simple regex. Do not parse the full description for card display — just strip symbols and truncate.

## Registration (Built)

When `event.registration_required` is true, the detail page renders the real `RegisterForm` component (`app/events/[id]/RegisterForm.tsx`), backed by `registerForEventAction` and the `event_registrations` table (name, email, guest_count, waitlisted, cancelled, cancellation_token). Handles capacity + waitlist automatically; `promoteFromWaitlist` bumps the next waitlisted registrant when a confirmed spot opens up. `app/events/cancel/page.tsx` handles token-based self-service cancellation (`cancelRegistrationAction`).

Admins can preview the registrant list and email everyone still registered (e.g. a cancellation notice) via "Message registrants" in the admin editor below — see `getEventRegistrantsAction` / `sendEventRegistrantEmailAction` in `lib/CLAUDE.md`.

## Admin Editor

The real admin editor lives at `/events/add` (`app/events/add/EventsManager.tsx`), protected via `middleware.ts`. It handles create/edit/delete/publish, the "Message registrants" flow, and links out to `/events/email` (view/edit/send announcement drafts, see `lib/CLAUDE.md`) and `/events/email/preview` (preview/test-send the base announcement template for any published event).

`/admin/events` is a legacy route that now just `redirect()`s to `/events/add` (`app/admin/events/page.tsx`). Its `EventsManager.tsx` was an orphaned near-duplicate of `app/events/add/EventsManager.tsx`, no longer imported by anything since `page.tsx` redirects before ever rendering it; it's been deleted.
