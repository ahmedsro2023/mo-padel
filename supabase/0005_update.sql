-- Mo Padel: event details: description, end time, private events, courts, categories, social sign-up.
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
ALTER TABLE "tournaments" ADD COLUMN "description" text;
ALTER TABLE "tournaments" ADD COLUMN "ends_at" timestamp with time zone;
ALTER TABLE "tournaments" ADD COLUMN "is_private" boolean DEFAULT false NOT NULL;
ALTER TABLE "tournaments" ADD COLUMN "courts" text[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE "tournaments" ADD COLUMN "series_id" uuid;
ALTER TABLE "tournaments" ADD COLUMN "category" text;
ALTER TABLE "tournaments" ADD COLUMN "social_entry" text DEFAULT 'solo' NOT NULL;
CREATE INDEX "tournaments_series_idx" ON "tournaments" USING btree ("series_id");
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('e409cde65b963cd25cb5c2d517efaef606a902f1c91ddf46e61b41c45142ad8e', 1796400412488);
COMMIT;
