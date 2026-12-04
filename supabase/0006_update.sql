-- Mo Padel: live day for social events: players, rounds, scores, format settings.
-- Paste all of this in Supabase > SQL Editor and press Run. Run it once.
BEGIN;
CREATE TABLE "live_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"round" smallint NOT NULL,
	"court" smallint NOT NULL,
	"a1" uuid NOT NULL,
	"a2" uuid NOT NULL,
	"b1" uuid NOT NULL,
	"b2" uuid NOT NULL,
	"score_a" smallint,
	"score_b" smallint,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "live_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"player_id" uuid,
	"name" text NOT NULL,
	"rating" numeric(2, 1) NOT NULL,
	"checked_in" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "tournaments" ADD COLUMN "live_config" jsonb;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_a1_live_players_id_fk" FOREIGN KEY ("a1") REFERENCES "public"."live_players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_a2_live_players_id_fk" FOREIGN KEY ("a2") REFERENCES "public"."live_players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_b1_live_players_id_fk" FOREIGN KEY ("b1") REFERENCES "public"."live_players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_matches" ADD CONSTRAINT "live_matches_b2_live_players_id_fk" FOREIGN KEY ("b2") REFERENCES "public"."live_players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_players" ADD CONSTRAINT "live_players_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "live_players" ADD CONSTRAINT "live_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
CREATE UNIQUE INDEX "live_matches_slot_idx" ON "live_matches" USING btree ("tournament_id","round","court");
CREATE UNIQUE INDEX "live_players_player_idx" ON "live_players" USING btree ("tournament_id","player_id");
ALTER TABLE "live_players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_matches" ENABLE ROW LEVEL SECURITY;
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('1d429e77ef737887c31f9fe00c45372d1bc9ae0b1a5e70e3479857ef2ab8af82', 1796401103521);
COMMIT;
