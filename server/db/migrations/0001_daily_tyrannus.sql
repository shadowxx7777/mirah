ALTER TABLE "responses" ADD COLUMN "rater_name" text;--> statement-breakpoint
ALTER TABLE "responses" ADD COLUMN "is_named" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "surveys" ADD COLUMN "quota_source" text DEFAULT 'free' NOT NULL;