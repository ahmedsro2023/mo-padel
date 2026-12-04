ALTER TABLE "organizers" ADD COLUMN "message_templates" jsonb;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "share_message" text;