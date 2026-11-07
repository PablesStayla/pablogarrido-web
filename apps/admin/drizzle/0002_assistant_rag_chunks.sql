CREATE TABLE "assistant_chunks" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"locator" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"embedding" double precision[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assistant_chunks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_chunks_kind_locator_idx" ON "assistant_chunks" USING btree ("kind","locator");--> statement-breakpoint
GRANT SELECT ON "assistant_chunks" TO pegm_web;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "assistant_chunks" TO pegm_admin;--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "assistant_chunks_id_seq" TO pegm_admin;--> statement-breakpoint
CREATE POLICY pegm_web_read_assistant_chunks ON "assistant_chunks" FOR SELECT TO pegm_web USING (true);--> statement-breakpoint
CREATE POLICY pegm_admin_access_assistant_chunks ON "assistant_chunks" TO pegm_admin USING (true) WITH CHECK (true);--> statement-breakpoint
