-- Mo Padel: a tournament can be played across several places.
-- Paste all of this in Supabase > SQL Editor and press Run. Safe to run twice.
BEGIN;
alter table tournaments add column if not exists extra_venue_ids uuid[] not null default '{}'::uuid[];
INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
SELECT '8a2a48346a0082845cf9856c2ded3e0a5b6845578451e060e3b1277644a0ead7', 1796414587149
WHERE NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations WHERE hash = '8a2a48346a0082845cf9856c2ded3e0a5b6845578451e060e3b1277644a0ead7');
COMMIT;
