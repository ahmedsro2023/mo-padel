-- Mo Padel: tournament draw: seeds, groups, bracket links and published flag.
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
ALTER TABLE "matches" ADD COLUMN "next_match_id" uuid;
ALTER TABLE "matches" ADD COLUMN "next_slot" text;
ALTER TABLE "matches" ADD COLUMN "source_a" text;
ALTER TABLE "matches" ADD COLUMN "source_b" text;
ALTER TABLE "tournaments" ADD COLUMN "draw_config" jsonb;
ALTER TABLE "tournaments" ADD COLUMN "draw_published_at" timestamp with time zone;
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('92f9cebf4effbd472d60a7a669103932fd02f9abb8b96ae74c7f6887375f9db3', 1796401605494);
COMMIT;
