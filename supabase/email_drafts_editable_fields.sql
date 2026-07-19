-- Adds the fields needed to edit an event-announcement draft's content before
-- sending, using the same subject / preview text / markdown body / CTA shape
-- as the newsletter composer (see buildNewsletterEmail in lib/email-templates.ts).
-- Run this in the Supabase SQL editor.

ALTER TABLE email_drafts
    ADD COLUMN IF NOT EXISTS preview_text  TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS body_markdown TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS cta_text      TEXT,
    ADD COLUMN IF NOT EXISTS cta_url       TEXT;
