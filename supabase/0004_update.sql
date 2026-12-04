-- Mo Padel: passwords for every player, emails, profile photos, admin flag.
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
CREATE TABLE "player_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "organizers" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;
ALTER TABLE "players" ADD COLUMN "email" text;
ALTER TABLE "players" ADD COLUMN "password_hash" text;
ALTER TABLE "players" ADD COLUMN "photo_id" uuid;
ALTER TABLE "player_photos" ADD CONSTRAINT "player_photos_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
CREATE UNIQUE INDEX "players_email_idx" ON "players" USING btree ("email");
ALTER TABLE "player_photos" ENABLE ROW LEVEL SECURITY;
UPDATE "players" p SET "email" = lower(o."email"), "password_hash" = o."password_hash" FROM "organizers" o WHERE o."player_id" = p."id" AND p."password_hash" IS NULL;
UPDATE "organizers" SET "is_admin" = true WHERE "player_id" = '00000000-0000-4000-8000-000000000001';
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('f802318d334ada76728779e3c343d74fb864e420c63368bfb499ee8b6c7e66b4', 1796398790630);
COMMIT;
