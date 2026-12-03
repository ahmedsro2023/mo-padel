ALTER TABLE "players" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "open_matches" ADD COLUMN "example" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "example" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_email_unique" UNIQUE("email");