-- Newsletter subscribers table
-- Run this in the Supabase SQL editor before using the newsletter admin page.
-- Holds email addresses collected outside the pledge flow (e.g. paper sign-up
-- sheets at events) so they have a home distinct from the pledges table.

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT        NOT NULL UNIQUE,
    source      TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The app only ever talks to this table via the service-role key (see
-- lib/supabase.ts), which bypasses RLS. Enabling RLS with no policies here
-- means the public/browser-exposed anon key gets zero access to it over
-- Supabase's auto-generated REST API, instead of the default-open behavior.
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Paper sign-up sheet, Earth Day & Repair Fair 2026.
-- ON CONFLICT DO NOTHING makes this safe to re-run.
INSERT INTO newsletter_subscribers (email, source) VALUES
    ('rollesco@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('eponce222@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('stephanie.bedford@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('vanevaughn89@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('d-ferber@sbcglobal.net', 'Earth Day & Repair Fair 2026'),
    ('lilycohn2@yahoo.com', 'Earth Day & Repair Fair 2026'),
    ('63moody@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('amhurlow@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('rubyg580@aol.com', 'Earth Day & Repair Fair 2026'),
    ('wandajkrauss@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('ghkat11@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('charakessler@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('annienielsen372@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('clharleykitty89@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('cwenner37@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('heatherearthdancing@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('matparodi83@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('cyanidecherry@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('camden.powell@pm.me', 'Earth Day & Repair Fair 2026'),
    ('aliciabosscher@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('sassybee@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('pbthread2@gmail.com', 'Earth Day & Repair Fair 2026'),
    ('allyrosenb@gmail.com', 'Earth Day & Repair Fair 2026')
ON CONFLICT (email) DO NOTHING;
