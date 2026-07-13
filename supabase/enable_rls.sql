-- Enable Row Level Security on existing tables that hold PII (emails, names)
-- but weren't provisioned with RLS turned on via the checked-in SQL files.
--
-- Safe to run even if RLS is already enabled on some of these (idempotent,
-- no error). No policies are added: the app only ever accesses these tables
-- server-side via the service-role key (lib/supabase.ts), which bypasses RLS
-- entirely, so enabling RLS with zero policies just closes off the
-- public/browser-exposed anon key's default access over Supabase's
-- auto-generated REST API without changing anything the app does.
--
-- Run this in the Supabase SQL editor.

ALTER TABLE pledges              ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_articles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE events               ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_drafts         ENABLE ROW LEVEL SECURITY;
