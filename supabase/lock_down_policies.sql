-- Run the first query below in the Supabase SQL editor to see exactly which
-- policies are currently granting public (anon) access to pledges,
-- news_articles, and events. RLS being enabled does not remove existing
-- policies -- if a permissive "allow public read" policy already exists on
-- a table, it stays in effect regardless.
--
-- SELECT tablename, policyname, cmd, roles, qual
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN ('pledges', 'news_articles', 'events');
--
-- The app never needs the anon/authenticated role to read these tables
-- directly -- every read and write goes through server actions using the
-- service-role key (lib/supabase.ts), which bypasses RLS and policies
-- entirely. So it's safe to drop every existing policy on these tables.
--
-- pledges is the urgent one: its anon-readable columns include email and
-- verification_token, so a public policy there doesn't just leak ~93 real
-- email addresses, it lets anyone confirm/hijack another person's pledge.

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'pledges'
    LOOP
        EXECUTE format('DROP POLICY %I ON public.pledges', pol.policyname);
    END LOOP;
END $$;

-- news_articles and events are lower risk (published articles/events are
-- already shown to every site visitor on public pages), but the app doesn't
-- need anon access to them either, so lock those down too for consistency.

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'news_articles'
    LOOP
        EXECUTE format('DROP POLICY %I ON public.news_articles', pol.policyname);
    END LOOP;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'events'
    LOOP
        EXECUTE format('DROP POLICY %I ON public.events', pol.policyname);
    END LOOP;
END $$;
