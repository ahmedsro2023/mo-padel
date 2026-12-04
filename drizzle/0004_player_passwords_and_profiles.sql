CREATE TABLE "player_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "photo_id" uuid;--> statement-breakpoint
ALTER TABLE "player_photos" ADD CONSTRAINT "player_photos_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "players_email_idx" ON "players" USING btree ("email");--> statement-breakpoint
ALTER TABLE "player_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "players" p SET "email" = lower(o."email"), "password_hash" = o."password_hash" FROM "organizers" o WHERE o."player_id" = p."id" AND p."password_hash" IS NULL;--> statement-breakpoint
UPDATE "organizers" SET "is_admin" = true WHERE "player_id" = '00000000-0000-4000-8000-000000000001';
