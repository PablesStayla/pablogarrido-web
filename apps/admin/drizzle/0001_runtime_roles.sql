-- Roles de aplicación sin permisos DDL ni acceso público a datos privados.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pegm_web') THEN
    CREATE ROLE pegm_web NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'pegm_admin') THEN
    CREATE ROLE pegm_admin NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO pegm_web, pegm_admin;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pegm_admin;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pegm_admin;
--> statement-breakpoint
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','settings','projects','experience','education','certifications','skills','languages','messages','rate_limits','audit_log','analytics_events','courses','lessons','templates'] LOOP
    EXECUTE format('CREATE POLICY pegm_admin_access ON public.%I TO pegm_admin USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
--> statement-breakpoint
GRANT SELECT ON settings, projects, experience, education, certifications, skills, languages, courses, lessons, templates TO pegm_web;
--> statement-breakpoint
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['settings','projects','experience','education','certifications','skills','languages'] LOOP
    EXECUTE format('CREATE POLICY pegm_web_read ON public.%I FOR SELECT TO pegm_web USING (true)', t);
  END LOOP;
END $$;
--> statement-breakpoint
CREATE POLICY pegm_web_published_courses ON courses FOR SELECT TO pegm_web USING (status = 'published');
--> statement-breakpoint
CREATE POLICY pegm_web_published_templates ON templates FOR SELECT TO pegm_web USING (status = 'published');
--> statement-breakpoint
CREATE POLICY pegm_web_published_lessons ON lessons FOR SELECT TO pegm_web USING (EXISTS (SELECT 1 FROM courses WHERE courses.id = lessons.course_id AND courses.status = 'published'));
--> statement-breakpoint
GRANT INSERT ON messages TO pegm_web;
--> statement-breakpoint
GRANT USAGE ON SEQUENCE messages_id_seq TO pegm_web;
--> statement-breakpoint
CREATE POLICY pegm_web_contact ON messages FOR INSERT TO pegm_web WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits, analytics_events TO pegm_web;
--> statement-breakpoint
CREATE POLICY pegm_web_rate_limits ON rate_limits TO pegm_web USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY pegm_web_analytics ON analytics_events TO pegm_web USING (true) WITH CHECK (true);
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
