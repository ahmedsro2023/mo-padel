-- Mo Padel: full database setup for the Supabase SQL Editor.
-- Paste everything, press Run. Safe to run only once on an empty project.

BEGIN;

-- 0000_init
CREATE TYPE "public"."approval_mode" AS ENUM('manual', 'auto');
CREATE TYPE "public"."entry_status" AS ENUM('pending', 'approved', 'rejected', 'withdrawn');
CREATE TYPE "public"."tournament_format" AS ENUM('league', 'knockout', 'groups_knockout');
CREATE TYPE "public"."invite_kind" AS ENUM('partner', 'coorg', 'scorer');
CREATE TYPE "public"."match_format" AS ENUM('oneSet', 'bo3');
CREATE TYPE "public"."org_role" AS ENUM('full', 'scorer');
CREATE TYPE "public"."registration_type" AS ENUM('single', 'team');
CREATE TYPE "public"."result_type" AS ENUM('played', 'walkover', 'retired');
CREATE TYPE "public"."play_side" AS ENUM('right', 'left', 'both');
CREATE TYPE "public"."team_status" AS ENUM('in', 'waitlist');
CREATE TYPE "public"."tournament_status" AS ENUM('draft', 'pending_review', 'open', 'running', 'closed');
CREATE TABLE "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"tournament_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"status" "entry_status" DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"name" text NOT NULL,
	"team_ids" uuid[] NOT NULL
);
CREATE TABLE "invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"kind" "invite_kind" NOT NULL,
	"tournament_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"registration_id" uuid,
	"match_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invites_token_unique" UNIQUE("token")
);
CREATE TABLE "link_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"channel_key" text,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"stage" text NOT NULL,
	"round" smallint NOT NULL,
	"group_id" uuid,
	"court" text,
	"scheduled_at" timestamp with time zone,
	"team_a" uuid,
	"team_b" uuid,
	"result_type" "result_type",
	"sets" jsonb,
	"winner_team_id" uuid,
	"version" integer DEFAULT 0 NOT NULL
);
CREATE TABLE "open_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"created_by" uuid NOT NULL,
	"venue" text NOT NULL,
	"court" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"level_min" numeric(2, 1) NOT NULL,
	"level_max" numeric(2, 1) NOT NULL,
	"seats" jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "open_matches_code_unique" UNIQUE("code")
);
CREATE TABLE "organizers" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"club" text DEFAULT '' NOT NULL,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "otp_codes" (
	"phone" text PRIMARY KEY NOT NULL,
	"code_hash" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL
);
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"name" text NOT NULL,
	"rating" numeric(2, 1) NOT NULL,
	"side" "play_side" DEFAULT 'both' NOT NULL,
	"photo_url" text,
	"claimed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_phone_unique" UNIQUE("phone")
);
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"type" "registration_type" NOT NULL,
	"created_by" uuid NOT NULL,
	"channel_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "share_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"label" text NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "slug_history" (
	"old_slug" text PRIMARY KEY NOT NULL,
	"tournament_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"registration_id" uuid,
	"side_clash" boolean DEFAULT false NOT NULL,
	"right_player_id" uuid NOT NULL,
	"left_player_id" uuid NOT NULL,
	"status" "team_status" NOT NULL,
	"seed" smallint,
	"created_from" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "tournament_organizers" (
	"tournament_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"role" "org_role" DEFAULT 'full' NOT NULL
);
CREATE TABLE "tournaments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"short_code" text NOT NULL,
	"name" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"venue" text NOT NULL,
	"level_min" numeric(2, 1) NOT NULL,
	"level_max" numeric(2, 1) NOT NULL,
	"team_cap" numeric(3, 1),
	"capacity" smallint NOT NULL,
	"format" "tournament_format" NOT NULL,
	"match_format" "match_format" DEFAULT 'oneSet' NOT NULL,
	"approval_mode" "approval_mode" DEFAULT 'auto' NOT NULL,
	"applications_close_at" timestamp with time zone,
	"featured" boolean DEFAULT false NOT NULL,
	"prize" text,
	"cover_url" text,
	"status" "tournament_status" DEFAULT 'draft' NOT NULL,
	"organizer_id" uuid,
	"offline_teams" smallint DEFAULT 0 NOT NULL,
	"champion" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tournaments_slug_unique" UNIQUE("slug"),
	CONSTRAINT "tournaments_short_code_unique" UNIQUE("short_code")
);
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "entries" ADD CONSTRAINT "entries_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "entries" ADD CONSTRAINT "entries_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "entries" ADD CONSTRAINT "entries_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "entries" ADD CONSTRAINT "entries_decided_by_players_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "groups" ADD CONSTRAINT "groups_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_created_by_players_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "link_events" ADD CONSTRAINT "link_events_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_a_teams_id_fk" FOREIGN KEY ("team_a") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_b_teams_id_fk" FOREIGN KEY ("team_b") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "matches" ADD CONSTRAINT "matches_winner_team_id_teams_id_fk" FOREIGN KEY ("winner_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "open_matches" ADD CONSTRAINT "open_matches_created_by_players_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_created_by_players_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "share_channels" ADD CONSTRAINT "share_channels_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "slug_history" ADD CONSTRAINT "slug_history_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "teams" ADD CONSTRAINT "teams_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "teams" ADD CONSTRAINT "teams_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "teams" ADD CONSTRAINT "teams_right_player_id_players_id_fk" FOREIGN KEY ("right_player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "teams" ADD CONSTRAINT "teams_left_player_id_players_id_fk" FOREIGN KEY ("left_player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "tournament_organizers" ADD CONSTRAINT "tournament_organizers_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "tournament_organizers" ADD CONSTRAINT "tournament_organizers_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_organizer_id_players_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;
CREATE INDEX "activity_log_tournament_idx" ON "activity_log" USING btree ("tournament_id","created_at");
CREATE UNIQUE INDEX "entries_active_idx" ON "entries" USING btree ("tournament_id","player_id") WHERE status in ('pending','approved');
CREATE INDEX "link_events_tournament_idx" ON "link_events" USING btree ("tournament_id","kind");
CREATE INDEX "open_matches_starts_idx" ON "open_matches" USING btree ("status","starts_at");
CREATE UNIQUE INDEX "share_channels_key_idx" ON "share_channels" USING btree ("tournament_id","key");
CREATE UNIQUE INDEX "tournament_organizers_pk" ON "tournament_organizers" USING btree ("tournament_id","player_id");
CREATE INDEX "tournaments_status_starts_idx" ON "tournaments" USING btree ("status","starts_at");

-- 0001_enable_rls
-- Supabase exposes the public schema through its REST API with the anon key.
-- The app talks to Postgres directly from the server as the table owner, which bypasses RLS.
-- RLS on with no policies = the REST API sees nothing (players' phones stay private).
ALTER TABLE "activity_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "link_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "matches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "open_matches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organizers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "otp_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "registrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "share_channels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "slug_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tournament_organizers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tournaments" ENABLE ROW LEVEL SECURITY;

-- so `pnpm db:migrate` knows these are already applied
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint);
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ('d060dfb0fd6b2b182840d07ad8e489fce9230a31a0c260576a112f4608a6dec6', 1796283108962), ('73c9ca0270ef96abd834e0e89b3783d4ef490cec06c43566a727115e4428e60e', 1796284643144);

COMMIT;
