# app/events/ — Public Events Pages + Admin Event/Email Flows

## Routes

```
events/
  page.tsx              → /events               (public event list)
  [slug]/
    page.tsx             → /events/:slug         (public event detail)
    EventRegistration.tsx — client wrapper: info block, top/bottom Register buttons, registration modal (rendered when registration_required)
    RegisterForm.tsx     — registration form (client), rendered inside the EventRegistration modal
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
- `getPublishedEventAction(slug)` — used on the detail page

Only events with `published = true` are shown. Drafts are invisible to the public.

## URL Slug

Public event URLs use a descriptive `slug` column (`"<year>-<slugified-title>"`, e.g. `2026-august-e-cycle-drive`) instead of the raw `id`. `saveEventAction` generates the slug once at creation time via `generateUniqueEventSlug()` (appending `-2`, `-3`, ... on collision) and never regenerates it on edit, so a shared link stays valid even if the title changes later. The `id` (uuid) is still the primary key and is what registration, capacity, and email-draft rows reference internally &mdash; only the public-facing route param changed.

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

The list page splits events into "Upcoming" and "Past" sections by comparing each event's *end* to the current time (`eventEndsAt()` in `page.tsx`): `end_date` when one is set, otherwise the end of the start day. A multi-day event stays "Upcoming" for its whole run, not just its first day. Past events are shown in reverse chronological order, dimmed.

Because the stored timestamps are Central Time wall-clock strings with no zone, the comparison uses `nowInCentralTime()` rather than `new Date()` — on Vercel the server runs in UTC, so a plain `new Date()` comparison would flip same-day events to "Past" at 7pm CT (6pm during standard time).

## Event Cards

The `EventCard` component (defined inline in `page.tsx`) strips markdown from the description for the preview snippet using a simple regex. Do not parse the full description for card display — just strip symbols and truncate.

## Registration (Built)

When `event.registration_required` is true, the detail page renders `EventRegistration` (`app/events/[slug]/EventRegistration.tsx`), a client component that owns the open/close state for a Headless UI `Dialog` modal and renders two "Register" trigger buttons: one right after the info block (date/location/registration-status lines), one after the event body (passed in as `children` so the description stays server-rendered). The "Full &mdash; join the waitlist" status text is also a button wired to the same modal. The modal itself wraps `RegisterForm` (`app/events/[slug]/RegisterForm.tsx`, Cancel + Submit buttons; closes on Cancel, backdrop click, or Escape via Headless UI's default `Dialog` behavior), backed by `registerForEventAction` and the `event_registrations` table (name, email, guest_count, waitlisted, cancelled, cancellation_token). `RegisterForm` only renders the "Additional guests" dropdown when `event.allow_guests` is true. Handles capacity + waitlist automatically; `promoteFromWaitlist` bumps the next waitlisted registrant when a confirmed spot opens up. `app/events/cancel/page.tsx` handles token-based self-service cancellation (`cancelRegistrationAction`).

Admins can preview the registrant list and email everyone still registered (e.g. a cancellation notice) via "Message registrants" in the admin editor below — see `getEventRegistrantsAction` / `sendEventRegistrantEmailAction` in `lib/CLAUDE.md`.

## Admin Editor

The real admin editor lives at `/events/add` (`app/events/add/EventsManager.tsx`), protected via `middleware.ts`. It handles create/edit/delete/publish, the "Message registrants" flow, and links out to `/events/email` (view/edit/send announcement drafts, see `lib/CLAUDE.md`) and `/events/email/preview` (preview/test-send the base announcement template for any published event).

`/admin/events` is a legacy route that now just `redirect()`s to `/events/add` (`app/admin/events/page.tsx`). Its `EventsManager.tsx` was an orphaned near-duplicate of `app/events/add/EventsManager.tsx`, no longer imported by anything since `page.tsx` redirects before ever rendering it; it's been deleted.
