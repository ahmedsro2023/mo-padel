ALTER TABLE "tournaments" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "is_private" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "courts" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "series_id" uuid;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "social_entry" text DEFAULT 'solo' NOT NULL;--> statement-breakpoint
CREATE INDEX "tournaments_series_idx" ON "tournaments" USING btree ("series_id");