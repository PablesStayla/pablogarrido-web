import { defineConfig } from "drizzle-kit";

// Migrations run explicitly in CI or a controlled deployment step.
// Use Supabase's session pooler/direct URL for schema migrations.
const url = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_MIGRATION_URL o DATABASE_URL es obligatoria para Drizzle Kit.");
}
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
