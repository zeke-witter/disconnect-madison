# lib/ — Shared Library Code

## Files

### `actions.ts` — Server Actions

All server actions. Top of file has `'use server'`. Direct imports from this file are safe from any component (server or client).

**Pledge flow:**
- `submitPledgeAction(initialState, formData)` — validates honeypot + Turnstile token + email + pledge type, inserts unconfirmed pledge row, sends verification email via Resend. Returns `{ success, message, email? }`.
- `resendVerificationAction(prevState, formData)` — resends verification email for an unconfirmed pledge. Always returns success (avoids leaking whether an email is in the DB).
- `verifyPledgeAction(token: string)` — marks pledge as confirmed. Dev tokens (`dev-reduce`, `dev-break`, `dev-quit`, `dev-fail`) bypass Supabase when not in production. Returns `{ success, message, pledgeAction? }`.
- `submitReferralAction(token, source, otherText?)` — updates `referral_source` on confirmed pledge. Silent no-op on bad input.

**Pledge reads:**
- `getPledgesAction()` — returns `{ reduce_screen_time, take_a_break, quit_for_good }` counts of confirmed pledges. Uses `noStore()` for live data.
- `getAllPledgesAction()` — all pledge rows (dev/staging management page).

**News articles:**
- `addNewsArticleAction(initialState, formData)` — admin only, fetches og:title + og:image from URL, inserts into `news_articles`, submits to Wayback Machine (non-blocking). Returns `{ success, message, needsManual?, url?, title? }`.
- `getNewsArticlesAction()` — returns 10 most recent articles.
- `getAllNewsArticlesAction()` — returns all articles with `archived_url`.

**Dev-only (no-op in production via `process.env.VERCEL_ENV` check):**
- `deletePledgeAction(formData)` — delete single pledge by id
- `deleteAllPledgesAction()` — delete all pledges
- `deleteNewsArticleAction(formData)` — delete single article
- `deleteAllNewsArticlesAction()` — delete all articles

**Contact:**
- `submitContactAction(initialState, formData)` — validates fields, sends email to `CONTACT_EMAIL` env var via Resend with sender as reply-to.

**Events (admin CRUD + public reads):**
- `getPublishedEventsAction()` / `getPublishedEventAction(slug)` — public, only `published = true` events, used on `/events` and `/events/[slug]`. Lookup is by the `slug` column, not `id` (see `app/events/CLAUDE.md`).
- `getPublishedEventRegistrationCountsAction()` — public, `{ [eventId]: confirmedAttendeeCount }` (sums `1 + guest_count` per non-cancelled, non-waitlisted registration), used for "X/Y spots left" on the event list
- `getAllEventsAction()` — admin only, all events (published and draft), for `/events/add`
- `saveEventAction(prevState, formData)` — admin only, upserts an event (create or edit, keyed on `id`). On create, generates a unique `slug` (`generateUniqueEventSlug()`, `"<year>-<slugified-title>"`) that never changes afterward. Also saves `allow_guests` (controls whether the public registration form shows the "Additional guests" dropdown).
- `deleteEventAction(formData)` — admin only, deletes an event

**Event registration:**
- `registerForEventAction`, `cancelRegistrationAction` — public registration flow, handles capacity + waitlist, token-based cancellation. `promoteFromWaitlist` is an internal (non-exported) helper `cancelRegistrationAction` calls to bump the next waitlisted registrant when a confirmed spot opens up — not a standalone callable action.
- `getRegistrationByTokenAction(token)` — public, looks up a registration for the `/events/cancel` confirmation screen
- `getEventRegistrationSummaryAction(eventId)` — public, `{ confirmedAttendees, waitlistedCount }` for one event's detail page
- `getEventRegistrantsAction(eventId)` — admin only, active (non-cancelled) registrants for one event, for previewing recipients before messaging them
- `sendEventRegistrantEmailAction(prevState, formData)` — admin only, sends a one-off message (e.g. a cancellation notice) to every active registrant of a single event, individually via `resend.emails.send` (not a Resend broadcast, since registrants aren't necessarily in the newsletter audience). Always bcc's `zeke@disconnectmadison.org` a copy of each send. Uses `buildEventRegistrantEmail()`, which has no unsubscribe link since registrants didn't opt into marketing. UI: the "Message registrants" button in `app/events/add/EventsManager.tsx`.
- `getAllEventRegistrationsAction()` / `deleteEventRegistrationAction(formData)` / `deleteAllEventRegistrationsAction()` — dev/staging management, used on `/dev`'s Event Registrations section

**Event email drafts (announcements to the full newsletter/pledge list):**
- `getEmailDraftsAction()` — admin only, all drafts newest first
- `updateEmailDraftAction(formData)` — admin only, saves edits (subject, preview text, markdown body, CTA text/URL) to a draft and re-renders `body_html` via `buildNewsletterEmail()`. Editing UI: `app/events/email/DraftEditor.tsx`, reached via "Edit"/"View" on `/events/email`.
- `sendEventDraftTestAction(formData)` — admin only, sends a test of a draft's current (possibly unsaved) content to one address, mirrors `sendNewsletterTestAction`
- `sendEmailDraftAction(formData)` — admin only, rebuilds html/text fresh from the draft's stored fields and broadcasts via `resend.broadcasts.create` to the full `RESEND_AUDIENCE_ID` list; marks the draft `sent`
- `deleteEmailDraftAction(formData)` — admin only, deletes a draft
- There is currently no way to create a new draft from scratch — the per-event "Draft email" auto-create button was removed. `/events/email` (via `EmailManager.tsx`) can only view, edit, test-send, broadcast-send, or delete existing drafts.
- Draft rows live in the `email_drafts` table: `id, subject, preview_text, body_markdown, cta_text, cta_url, body_html, event_id, event_title, status ('draft'|'sent'), created_at, sent_at`. See `supabase/email_drafts_editable_fields.sql`.

**Newsletter (non-event broadcasts):**
- `addNewsletterSubscriberAction(formData)` — admin only, adds a manually-collected address (e.g. a paper sign-up sheet) to the `newsletter_subscribers` table and the Resend audience
- `getNewsletterSubscribersAction()` — admin only, lists all manual subscribers
- `reconcileNewsletterAudienceAction()` — admin only, syncs the Resend audience against the union of confirmed+opted-in pledges and `newsletter_subscribers`; removes contacts in neither source, backfills missing ones
- `sendNewsletterTestAction(formData)` / `sendNewsletterBroadcastAction(formData)` — build via `buildNewsletterEmail()` and send a single test or broadcast to the full list, same shape as the event-email test/send actions above

---

### `supabase.ts` — Server-Side DB Client

```typescript
import { supabase } from '@/lib/supabase';
```

Uses `SUPABASE_URL` + `SUPABASE_SECRET_KEY` (service role key). **Server-only.** Never import in Client Components or expose to the browser. Used in all server actions for DB reads/writes.

Query pattern:
```typescript
const { data, error } = await supabase
    .from('table_name')
    .select('col1, col2')
    .eq('column', value)
    .order('created_at', { ascending: false })
    .limit(10);
```

---

### `supabase-auth.ts` — SSR Auth Client

```typescript
import { createServerAuthClient } from '@/lib/supabase-auth';
const authClient = await createServerAuthClient();
const { data: { user } } = await authClient.auth.getUser();
```

Uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` + `cookies()` for SSR. Used in Server Components and server actions that need to verify auth (e.g., `addNewsArticleAction`). The `setAll` cookie setter silently ignores errors (expected in Server Components).

---

### `supabase-browser.ts` — Browser Client

```typescript
import { createBrowserClient } from '@/lib/supabase-browser';
const supabase = createBrowserClient();
```

Uses anon key. Used only in Client Components (currently just `LogoutButton.tsx`).

---

### `metadata.ts` — SEO Config

```typescript
import { siteConfig, baseMetadata } from '@/lib/metadata';
```

- `siteConfig`: `{ name, description, url, links }` — canonical site identity
- `baseMetadata`: Full `Metadata` object used in root `app/layout.tsx`. Includes OG + Twitter cards and robots. The OG/Twitter image is generated by `app/opengraph-image.tsx`, and favicons come from file conventions (`app/icon.svg`, `app/apple-icon.png`, `public/favicon.ico`) — not declared here.
- Individual pages override with their own `export const metadata` — the title template `%s | Disconnect Madison` is applied automatically.

---

### `types.ts` — Shared Types

Plain type definitions (no runtime code) shared between `actions.ts` and pages/components: `EventRow`, `EventRegistration`, `EmailDraft`, `NewsletterSubscriber`, `NewsArticleActionState` (the `useActionState` state shape for `add-news/page.tsx`, since that action's return type includes optional fields TS can't narrow without an explicit shared type).

---

### `quiz.ts` — Quiz Logic

```typescript
import { questions, getLevel, results } from '@/lib/quiz';
```

- `questions`: Array of 10 question objects `{ id, question, options: [{ label, value }] }`. Values are 0–3.
- `getLevel(score: number): ResultLevel` — `0–7` = `'low'`, `8–17` = `'medium'`, `18+` = `'high'`
- `results`: Record mapping `ResultLevel` to `{ title, body, links[] }` for the result display

---

## Environment Variables

| Variable | Client/Server | Used In | Notes |
|---|---|---|---|
| `SUPABASE_URL` | Server | `lib/supabase.ts` | Service role — never expose |
| `SUPABASE_SECRET_KEY` | Server | `lib/supabase.ts` | Service role — never expose |
| `NEXT_PUBLIC_SUPABASE_URL` | Both | `lib/supabase-auth.ts`, `middleware.ts`, `lib/supabase-browser.ts` | Safe to expose |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Both | `lib/supabase-auth.ts`, `middleware.ts`, `lib/supabase-browser.ts` | Safe to expose |
| `RESEND_API_KEY` | Server | `lib/actions.ts` | Never expose |
| `RESEND_AUDIENCE_ID` | Server | `lib/actions.ts` | Newsletter audience |
| `TEST_EMAIL` | Server | `lib/actions.ts` | Optional default address for test-email actions; falls back to `zeke@disconnectmadison.org` |
| `CONTACT_EMAIL` | Server | `lib/actions.ts` | Where contact form goes |
| `NEXT_PUBLIC_BASE_URL` | Both | `lib/actions.ts` | Used to build verify URLs. `http://localhost:3000` locally |
| `VERCEL_URL` | Server | `lib/actions.ts` | Auto-set by Vercel; fallback for base URL |
| `VERCEL_ENV` | Server | `lib/actions.ts` | `'production'` in prod; used to gate dev-only actions |

All env vars must be set in `.env.local` (local dev) and in Vercel project settings (staging/production).

---

## Email Pattern

Resend is initialized once at module level:
```typescript
const resend = new Resend(process.env.RESEND_API_KEY);
```

All emails sent as raw HTML strings (not React Email). From address: `Disconnect Madison <hello@disconnectmadison.org>`.

Template builder functions return `string`. Example:
```typescript
function buildVerificationEmail(pledgeAction: string, verifyUrl: string): string {
    return `<!DOCTYPE html>...${verifyUrl}...`;
}
```

`lib/email-templates.ts` also has `buildNewsletterEmail({ subject, previewText, bodyMarkdown, ctaText?, ctaUrl? })` for one-off newsletter broadcasts (not tied to an event). `bodyMarkdown` is parsed with the same `marked` convention as event descriptions (headings, bold/italic, links, lists), then styled with inline brand colors since email clients ignore `<style>` blocks and external CSS (see `styleMarkdownHtml()`). It shares a `renderEmailShell()` helper with the current brand tokens (forest/lime/cream from `BRAND.md`, not the older colors baked into the event/verification templates). Include Resend's `{{{unsubscribe}}}` placeholder in the footer (handled by the shell).

To compose, test, and send a newsletter: go to `/admin/newsletter` (admin auth required, protected via `middleware.ts`), fill in subject/preview text/body, click "Sync audience" once to make sure the Resend list matches Supabase, "Send test" to check it in a real inbox first, then "Send to list" to broadcast. The compose form is stateless — nothing is saved as a draft, unlike the event-email drafts above.

`buildEventAnnouncementEmail(event, baseUrl)` is a separate, older template (pre-brand-overhaul colors, not `renderEmailShell()`) used only by `sendTestEmailAction` and the `/events/email/preview` "Preview template" page — a way to preview/test-send what an event announcement *would* look like for any published event, independent of the draft system above. Its description rendering parses the event's markdown properly via `marked.parse()` + a local `styleEventDescriptionHtml()` (not a strip-and-truncate regex), so headings/bold/lists render correctly.
