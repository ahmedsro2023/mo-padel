ALTER TABLE "matches" ADD COLUMN "next_match_id" uuid;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "next_slot" text;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "source_a" text;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "source_b" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "draw_config" jsonb;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "draw_published_at" timestamp with time zone;