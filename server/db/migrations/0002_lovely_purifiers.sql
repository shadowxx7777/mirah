CREATE TABLE "response_answers" (
	"response_id" uuid NOT NULL,
	"question_id" text NOT NULL,
	"value" jsonb NOT NULL,
	CONSTRAINT "response_answers_response_id_question_id_pk" PRIMARY KEY("response_id","question_id")
);
--> statement-breakpoint
ALTER TABLE "surveys" ALTER COLUMN "self_ratings" SET DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "surveys" ADD COLUMN "kind" text DEFAULT 'personality' NOT NULL;--> statement-breakpoint
ALTER TABLE "surveys" ADD COLUMN "questions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "response_answers" ADD CONSTRAINT "response_answers_response_id_responses_id_fk" FOREIGN KEY ("response_id") REFERENCES "public"."responses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "response_answers_question_idx" ON "response_answers" USING btree ("question_id");