-- Mo Padel update 2: organizer email/password, example flags, optional phone.
-- Paste into the Supabase SQL Editor and Run once.
BEGIN;
ALTER TABLE "players" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "open_matches" ADD COLUMN "example" boolean DEFAULT false NOT NULL;
ALTER TABLE "organizers" ADD COLUMN "email" text;
ALTER TABLE "organizers" ADD COLUMN "password_hash" text;
ALTER TABLE "tournaments" ADD COLUMN "example" boolean DEFAULT false NOT NULL;
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_email_unique" UNIQUE("email");
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('d32b555ab8e8ab1cd8fc64575b3c4725a5f8feb6f4c5113a3aeff28c29a13050', 1796290248245);
COMMIT;
