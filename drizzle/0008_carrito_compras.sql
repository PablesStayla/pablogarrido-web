CREATE TABLE "purchases" (
	"id" serial PRIMARY KEY NOT NULL,
	"public_token_hash" text NOT NULL,
	"buyer_name" text NOT NULL,
	"buyer_email" text NOT NULL,
	"amount_clp" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text DEFAULT 'mp' NOT NULL,
	"mp_preference_id" text,
	"mp_payment_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"purchase_id" integer NOT NULL,
	"product_type" text NOT NULL,
	"product_id" integer NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"unit_price_clp" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"mp_payment_id" text,
	"topic" text NOT NULL,
	"payload" jsonb NOT NULL,
	"signature_valid" boolean DEFAULT false NOT NULL,
	"processed" boolean DEFAULT false NOT NULL,
	"error" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_public_token_idx" ON "purchases" USING btree ("public_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_mp_payment_idx" ON "purchases" USING btree ("mp_payment_id");--> statement-breakpoint
CREATE INDEX "purchases_status_idx" ON "purchases" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "purchase_items_purchase_idx" ON "purchase_items" USING btree ("purchase_id");--> statement-breakpoint
CREATE INDEX "payment_events_payment_idx" ON "payment_events" USING btree ("mp_payment_id");--> statement-breakpoint
ALTER TABLE "purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "purchase_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payment_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "purchases" TO pegm_web;--> statement-breakpoint
GRANT SELECT, INSERT ON "purchase_items" TO pegm_web;--> statement-breakpoint
GRANT SELECT, INSERT ON "payment_events" TO pegm_web;--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "purchases_id_seq", "purchase_items_id_seq", "payment_events_id_seq" TO pegm_web;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "purchases", "purchase_items", "payment_events" TO pegm_admin;--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "purchases_id_seq", "purchase_items_id_seq", "payment_events_id_seq" TO pegm_admin;--> statement-breakpoint
CREATE POLICY pegm_web_purchases ON "purchases" TO pegm_web USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY pegm_web_purchase_items ON "purchase_items" TO pegm_web USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY pegm_web_payment_events ON "payment_events" TO pegm_web USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY pegm_admin_access_purchases ON "purchases" TO pegm_admin USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY pegm_admin_access_purchase_items ON "purchase_items" TO pegm_admin USING (true) WITH CHECK (true);--> statement-breakpoint
CREATE POLICY pegm_admin_access_payment_events ON "payment_events" TO pegm_admin USING (true) WITH CHECK (true);--> statement-breakpoint
REVOKE ALL ON "purchases", "purchase_items", "payment_events" FROM anon, authenticated;--> statement-breakpoint
REVOKE ALL ON SEQUENCE "purchases_id_seq", "purchase_items_id_seq", "payment_events_id_seq" FROM anon, authenticated;
