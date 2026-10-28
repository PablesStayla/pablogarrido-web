#!/usr/bin/env node
/** Safe, one-shot SQLite JSON -> PostgreSQL importer.
 * Uses a *new, empty* PostgreSQL database with the migration already applied.
 * Never drops schemas/tables; --apply is required for a real import.
 */
import { readFileSync } from "node:fs";
import { Pool } from "pg";

const TABLES = [
  "users",
  "settings",
  "projects",
  "experience",
  "education",
  "certifications",
  "skills",
  "languages",
  "messages",
  "rate_limits",
  "audit_log",
  "analytics_events",
  "courses",
  "lessons",
  "templates",
];
const DATES = {
  users: ["created_at"],
  settings: ["updated_at"],
  projects: ["created_at", "updated_at"],
  messages: ["created_at"],
  audit_log: ["created_at"],
  courses: ["created_at", "updated_at"],
  lessons: ["created_at", "updated_at"],
  templates: ["created_at", "updated_at"],
};
const BOOLEAN_COLUMNS = {
  projects: ["featured"],
  messages: ["read"],
};
const JSON_COLUMNS = { projects: ["tags"], experience: ["highlights"] };
const identityTables = new Set([
  "users",
  "projects",
  "experience",
  "education",
  "certifications",
  "skills",
  "languages",
  "messages",
  "audit_log",
  "courses",
  "lessons",
  "templates",
]);

const fileIdx = process.argv.indexOf("--file");
const file = fileIdx !== -1 ? process.argv[fileIdx + 1] : undefined;
const apply = process.argv.includes("--apply");
if (!file)
  throw new Error("Uso: node scripts/import-sqlite-export.mjs --file data/backup.json [--apply]");
const target = process.env.MIGRATION_TARGET_URL;
if (!target?.startsWith("postgres")) throw new Error("MIGRATION_TARGET_URL PostgreSQL requerida");
const parsedTarget = new URL(target);
if (!parsedTarget.hostname || !parsedTarget.pathname)
  throw new Error("Destino PostgreSQL inválido");
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.format !== "pegm-sqlite-export-v1" || !backup.tables)
  throw new Error("Formato de backup no válido");
for (const name of TABLES)
  if (!Array.isArray(backup.tables[name])) throw new Error(`Falta tabla: ${name}`);

const pool = new Pool({ connectionString: target, max: 1, connectionTimeoutMillis: 10000 });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  // Import is only allowed onto an EMPTY database, with all 15 PG tables present.
  // No partially migrated production DB can be modified.
  for (const name of TABLES) {
    const check = await client.query(`SELECT count(*)::int AS n FROM "${name}"`);
    if (check.rows[0].n !== 0)
      throw new Error(`La tabla ${name} no está vacía: importación bloqueada`);
  }
  const counts = {};
  for (const name of TABLES) {
    const rows = backup.tables[name];
    counts[name] = rows.length;
    for (const originalRow of rows) {
      const row = { ...originalRow };
      const keys = Object.keys(row);
      if (keys.length === 0 || keys.some((k) => !/^[a-z_][a-z0-9_]*$/.test(k)))
        throw new Error("Columna inesperada");
      for (const k of DATES[name] ?? []) {
        if (row[k] != null) {
          const n = Number(row[k]);
          if (!Number.isFinite(n)) throw new Error(`Fecha inválida en ${name}.${k}`);
          row[k] = new Date(n);
        }
      }
      for (const k of BOOLEAN_COLUMNS[name] ?? []) if (row[k] != null) row[k] = Boolean(row[k]);
      for (const k of JSON_COLUMNS[name] ?? []) {
        if (row[k] != null)
          row[k] = JSON.stringify(typeof row[k] === "string" ? JSON.parse(row[k]) : row[k]);
      }
      const columns = keys.map((k) => `"${k}"`).join(", ");
      const placeholders = keys.map((_, n) => `$${n + 1}`).join(", ");
      const values = keys.map((k) => row[k]);
      await client.query(`INSERT INTO "${name}" (${columns}) VALUES (${placeholders})`, values);
    }
    const actual = Number((await client.query(`SELECT count(*) AS n FROM "${name}"`)).rows[0].n);
    if (actual !== rows.length) throw new Error(`Conteo no coincide en ${name}`);
    if (apply && identityTables.has(name) && rows.length) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${name}', 'id'), (SELECT max(id) FROM "${name}"), true)`,
      );
    }
  }
  if (apply) {
    await client.query("COMMIT");
    console.log("Importación confirmada. Conteos:", counts);
  } else {
    await client.query("ROLLBACK");
    console.log("DRY RUN (sin guardar datos). Conteos:", counts);
    console.log("Para importar a la misma BD VACÍA usa --apply. Confirma previamente el destino.");
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  client.release();
  await pool.end();
}
