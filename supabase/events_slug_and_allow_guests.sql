-- Descriptive, year-prefixed slug for public event URLs (replaces raw uuid in /events/:id)
ALTER TABLE events ADD COLUMN IF NOT EXISTS slug TEXT;

-- Backfill: "<year>-<slugified-title>", e.g. "2026-august-e-cycle-drive"
UPDATE events
SET slug = to_char(date, 'YYYY') || '-' ||
    regexp_replace(
        regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g'),
        '(^-+|-+$)', '', 'g'
    )
WHERE slug IS NULL;

-- Disambiguate any duplicate slugs (same year + title) by appending -2, -3, ...
WITH ranked AS (
    SELECT id, slug, row_number() OVER (PARTITION BY slug ORDER BY created_at) AS rn
    FROM events
)
UPDATE events e
SET slug = e.slug || '-' || ranked.rn
FROM ranked
WHERE e.id = ranked.id AND ranked.rn > 1;

ALTER TABLE events ALTER COLUMN slug SET NOT NULL;
ALTER TABLE events ADD CONSTRAINT events_slug_key UNIQUE (slug);

-- Per-event control over whether the registration form shows the "Additional guests" field.
-- Defaults to true to preserve existing behavior for events created before this column existed.
ALTER TABLE events ADD COLUMN IF NOT EXISTS allow_guests BOOLEAN NOT NULL DEFAULT true;
