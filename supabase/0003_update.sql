-- Mo Padel: Social/Competition play, rules, saved places with court photos.
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
CREATE TYPE "public"."play_type" AS ENUM('social', 'competition');
CREATE TABLE "venue_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"width" smallint NOT NULL,
	"height" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"area" text DEFAULT '' NOT NULL,
	"map_url" text,
	"photo_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "registrations" ADD COLUMN "agreed_rules_at" timestamp with time zone;
ALTER TABLE "tournaments" ADD COLUMN "play_type" "play_type" DEFAULT 'competition' NOT NULL;
ALTER TABLE "tournaments" ADD COLUMN "rules" text;
ALTER TABLE "tournaments" ADD COLUMN "venue_id" uuid;
ALTER TABLE "venue_photos" ADD CONSTRAINT "venue_photos_organizer_id_players_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "venues" ADD CONSTRAINT "venues_organizer_id_players_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "venues" ADD CONSTRAINT "venues_photo_id_venue_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."venue_photos"("id") ON DELETE no action ON UPDATE no action;
CREATE UNIQUE INDEX "venues_org_name_idx" ON "venues" USING btree ("organizer_id","name");
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "venues" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "venue_photos" ENABLE ROW LEVEL SECURITY;
-- examples already loaded: rules on competitions, saved places, two social nights (same as a fresh load)
UPDATE "tournaments" SET "rules" = $rules$1. Check in at the desk 20 minutes before your first match. A team more than 10 minutes late loses the match.
2. Matches follow the format on this page. At deuce we play golden point: the receiving team chooses the side.
3. Serve underhand, after one bounce, with the ball at or below waist height, diagonally into the opposite service box. Two faults lose the point.
4. The ball may hit the glass after bouncing on your side; it may not hit the glass or fence before bouncing.
5. Players call their own lines and lets honestly. If you can't agree, replay the point; the referee or organizer has the final word.
6. Stay with your registered partner. Changing partner needs the organizer's approval before the draw.
7. Proper padel shoes and sportswear only. Respect your opponents, the referee and the courts.
8. Report your score to the organizer straight after each match.$rules$ WHERE "example" AND "play_type" = 'competition';
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b1','00000000-0000-4000-8000-000000000001','Azizi Riviera, Meydan','Meydan','https://www.google.com/maps/search/?api=1&query=Azizi%20Riviera%20Meydan%20Dubai') ON CONFLICT DO NOTHING;
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b2','00000000-0000-4000-8000-000000000001','Azizi Riviera Courts, Meydan','Meydan','https://www.google.com/maps/search/?api=1&query=Azizi%20Riviera%20Meydan%20Dubai') ON CONFLICT DO NOTHING;
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b3','00000000-0000-4000-8000-000000000001','Azizi Venice, Dubai South','Dubai South','https://www.google.com/maps/search/?api=1&query=Azizi%20Venice%20Dubai%20South') ON CONFLICT DO NOTHING;
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b4','00000000-0000-4000-8000-000000000001','Azizi Farishta, Al Furjan','Al Furjan','https://www.google.com/maps/search/?api=1&query=Azizi%20Farishta%20Al%20Furjan%20Dubai') ON CONFLICT DO NOTHING;
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b5','00000000-0000-4000-8000-000000000001','Azizi Beach Oasis, Dubai Studio City','Dubai Studio City','https://www.google.com/maps/search/?api=1&query=Azizi%20Beach%20Oasis%20Dubai%20Studio%20City') ON CONFLICT DO NOTHING;
INSERT INTO "venues" ("id","organizer_id","name","area","map_url") VALUES ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000b6','00000000-0000-4000-8000-000000000001','Azizi Mina, Palm Jumeirah','Palm Jumeirah','https://www.google.com/maps/search/?api=1&query=Azizi%20Mina%20Palm%20Jumeirah') ON CONFLICT DO NOTHING;
UPDATE "tournaments" t SET "venue_id" = v."id" FROM "venues" v WHERE t."example" AND v."organizer_id" = t."organizer_id" AND v."name" = t."venue";
DELETE FROM "teams" WHERE "tournament_id" IN ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000a2','6d0c6b7a-1f2e-4b3c-9a8d-0000000000a4');
UPDATE "tournaments" SET "play_type" = 'social', "rules" = NULL, "level_min" = 0, "level_max" = 7, "approval_mode" = 'auto' WHERE "id" IN ('6d0c6b7a-1f2e-4b3c-9a8d-0000000000a2','6d0c6b7a-1f2e-4b3c-9a8d-0000000000a4');
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('068d91638b6cb49afbd93f3507ae20e980574bf1a353290c05212430ea2ac588', 1796308300622);
COMMIT;
