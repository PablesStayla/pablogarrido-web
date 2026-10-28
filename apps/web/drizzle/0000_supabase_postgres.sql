-- Supabase PostgreSQL initial schema for PEGM.
-- Run migrations with a trusted database role, not with anon/authenticated.
-- No RLS policies: Supabase Data API cannot expose these tables.
-- The Next.js server uses a private DB connection; never expose DATABASE_URL.
CREATE TABLE "users" ("id" SERIAL PRIMARY KEY, "email" text NOT NULL UNIQUE, "name" text NOT NULL, "password_hash" text NOT NULL, "role" text NOT NULL DEFAULT 'ADMIN', "session_epoch" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "settings" ("id" integer PRIMARY KEY, "name" text NOT NULL, "title" text NOT NULL, "tagline" text NOT NULL, "location" text NOT NULL, "email" text NOT NULL, "linkedin" text NOT NULL, "github" text NOT NULL, "availability" text NOT NULL, "about_heading" text NOT NULL, "about_p1" text NOT NULL, "about_p2" text NOT NULL, "about_p3" text NOT NULL, "updated_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "projects" ("id" SERIAL PRIMARY KEY, "title" text NOT NULL, "category" text NOT NULL, "year" text NOT NULL, "summary" text NOT NULL, "tags" jsonb NOT NULL, "featured" boolean NOT NULL DEFAULT false, "sort_order" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "experience" ("id" SERIAL PRIMARY KEY, "period" text NOT NULL, "role" text NOT NULL, "company" text NOT NULL, "highlights" jsonb NOT NULL, "sort_order" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "education" ("id" SERIAL PRIMARY KEY, "period" text NOT NULL, "degree" text NOT NULL, "school" text NOT NULL, "note" text NOT NULL DEFAULT '', "sort_order" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "certifications" ("id" SERIAL PRIMARY KEY, "name" text NOT NULL, "sort_order" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "skills" ("id" SERIAL PRIMARY KEY, "kind" text NOT NULL, "name" text NOT NULL, "sort_order" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "languages" ("id" SERIAL PRIMARY KEY, "name" text NOT NULL, "level" text NOT NULL, "sort_order" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "messages" ("id" SERIAL PRIMARY KEY, "name" text NOT NULL, "email" text NOT NULL, "body" text NOT NULL, "read" boolean NOT NULL DEFAULT false, "created_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "rate_limits" ("key" text PRIMARY KEY, "window_start" bigint NOT NULL, "count" integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE "audit_log" ("id" SERIAL PRIMARY KEY, "user_email" text NOT NULL, "action" text NOT NULL, "entity" text NOT NULL, "detail" text NOT NULL DEFAULT '', "event" text NOT NULL DEFAULT '', "ip_hash" text NOT NULL DEFAULT '', "user_agent" text NOT NULL DEFAULT '', "diff" text NOT NULL DEFAULT '', "created_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "analytics_events" ("id" text PRIMARY KEY, "visitor_id" text NOT NULL, "session_id" text NOT NULL, "page_id" text NOT NULL, "name" text NOT NULL, "path" text NOT NULL, "label" text NOT NULL DEFAULT '', "source" text NOT NULL DEFAULT 'Directo', "campaign" text NOT NULL DEFAULT '', "device" text NOT NULL, "browser" text NOT NULL, "country" text NOT NULL DEFAULT 'Desconocido', "value" double precision NOT NULL DEFAULT 0, "active_seconds" integer NOT NULL DEFAULT 0, "scroll_depth" integer NOT NULL DEFAULT 0, "created_at" bigint NOT NULL, "updated_at" bigint NOT NULL);
--> statement-breakpoint
CREATE TABLE "courses" ("id" SERIAL PRIMARY KEY, "slug" text NOT NULL, "title" text NOT NULL, "summary" text NOT NULL, "landing_md" text NOT NULL, "price_clp" integer NOT NULL, "status" text NOT NULL DEFAULT 'draft', "sort_order" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "lessons" ("id" SERIAL PRIMARY KEY, "course_id" integer NOT NULL, "slug" text NOT NULL, "title" text NOT NULL, "content_md" text NOT NULL, "sort_order" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE TABLE "templates" ("id" SERIAL PRIMARY KEY, "slug" text NOT NULL, "title" text NOT NULL, "description_md" text NOT NULL, "price_clp" integer NOT NULL, "file_name" text NOT NULL, "status" text NOT NULL DEFAULT 'draft', "sort_order" integer NOT NULL DEFAULT 0, "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
--> statement-breakpoint
CREATE INDEX "rate_limits_window_idx" ON "rate_limits" ("window_start");
--> statement-breakpoint
CREATE INDEX "audit_created_idx" ON "audit_log" ("created_at");
--> statement-breakpoint
CREATE INDEX "audit_action_idx" ON "audit_log" ("action", "created_at");
--> statement-breakpoint
CREATE INDEX "analytics_created_idx" ON "analytics_events" ("created_at");
--> statement-breakpoint
CREATE INDEX "analytics_session_idx" ON "analytics_events" ("session_id", "created_at");
--> statement-breakpoint
CREATE INDEX "analytics_name_idx" ON "analytics_events" ("name", "created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "courses_slug_idx" ON "courses" ("slug");
--> statement-breakpoint
CREATE INDEX "lessons_course_idx" ON "lessons" ("course_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "templates_slug_idx" ON "templates" ("slug");
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "experience" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "education" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "certifications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skills" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "languages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "courses" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "lessons" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "templates" ENABLE ROW LEVEL SECURITY;
