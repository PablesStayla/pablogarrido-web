/**
 * Script de backup y restore de la base de datos.
 *
 * Uso:
 *   node scripts/backup-restore.mjs backup   # Crear backup de la BD
 *   node scripts/backup-restore.mjs restore  # Restaurar desde backup
 *   node scripts/backup-restore.mjs list     # Listar backups disponibles
 *
 * Los backups se guardan en la carpeta backups/ con timestamp.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../src/db/schema.js";

const BACKUP_DIR = join(process.cwd(), "backups");
const DB_URL = process.env.TURSO_DATABASE_URL || "file:./data/site.db";
const DB_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

function ensureBackupDir() {
  if (!existsSync(BACKUP_DIR)) {
    mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function runBackup() {
  ensureBackupDir();
  const ts = timestamp();
  const backupFile = join(BACKUP_DIR, `backup-${ts}.sql`);
  const manifestFile = join(BACKUP_DIR, `backup-${ts}.manifest.json`);

  console.log(`[backup] Iniciando backup de ${DB_URL}...`);

  const client = createClient({
    url: DB_URL,
    authToken: DB_AUTH_TOKEN,
  });

  const db = drizzle(client, { schema });

  try {
    const tables = [
      "users", "settings", "projects", "experience", "education",
      "certifications", "skills", "languages", "messages",
      "rate_limits", "audit_log", "analytics_events",
      "courses", "lessons", "templates",
    ];

    const sqlLines = [
      `-- Backup generado el ${new Date().toISOString()}`,
      `-- Base de datos: ${DB_URL}`,
      `-- Tablas: ${tables.join(", ")}\n`,
    ];

    const tableStats = {};

    for (const table of tables) {
      try {
        const rows = await db.execute(`SELECT * FROM ${table}`);
        const rowData = rows.rows;
        tableStats[table] = { rows: rowData.length };

        sqlLines.push(`-- Tabla: ${table} (${rowData.length} filas)`);
        for (const row of rowData) {
          const columns = Object.keys(row);
          const values = columns.map((col) => {
            const val = row[col];
            if (val === null) return "NULL";
            if (typeof val === "string") return `'${val.replace(/'/g, "''")}'`;
            if (typeof val === "boolean") return val ? "1" : "0";
            return String(val);
          });
          sqlLines.push(
            `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")});`,
          );
        }
        sqlLines.push("");
      } catch (error) {
        console.warn(`[backup] Tabla ${table} no encontrada o error: ${error}`);
      }
    }

    writeFileSync(backupFile, sqlLines.join("\n") + "\n");

    const manifest = {
      timestamp: new Date().toISOString(),
      database: DB_URL,
      tables: tableStats,
      backupFile: basename(backupFile),
      totalTables: tables.length,
    };
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));

    console.log(`[backup] Completado: ${backupFile}`);
    console.log(`[backup] Manifiesto: ${manifestFile}`);
    console.log(
      `[backup] Tablas exportadas: ${Object.keys(tableStats).join(", ")}`,
    );
  } finally {
    client.close();
  }
}

function runList() {
  ensureBackupDir();
  const files = readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith(".manifest.json"))
    .sort()
    .reverse();

  if (files.length === 0) {
    console.log("[backup] No hay backups disponibles.");
    return;
  }

  console.log("[backup] Backups disponibles:\n");
  for (const manifestFile of files) {
    const manifest = JSON.parse(
      readFileSync(join(BACKUP_DIR, manifestFile), "utf8"),
    );
    console.log(`  📦 ${manifest.backupFile}`);
    console.log(`     Fecha: ${manifest.timestamp}`);
    console.log(`     Tablas: ${manifest.totalTables}`);
    const totalRows = Object.values(manifest.tables).reduce(
      (a, b) => a + b.rows,
      0,
    );
    console.log(`     Filas: ${totalRows}`);
    console.log("");
  }
}

async function runRestore(backupFile) {
  ensureBackupDir();

  let targetFile = backupFile;
  if (!targetFile) {
    const files = readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .reverse();
    if (files.length === 0) {
      console.error("[backup] No hay archivos de backup para restaurar.");
      process.exit(1);
    }
    targetFile = join(BACKUP_DIR, files[0]);
  }

  if (!existsSync(targetFile)) {
    console.error(`[backup] Archivo no encontrado: ${targetFile}`);
    process.exit(1);
  }

  console.log(`[backup] Restaurando desde ${targetFile}...`);

  const client = createClient({
    url: DB_URL,
    authToken: DB_AUTH_TOKEN,
  });

  const db = drizzle(client, { schema });

  try {
    const sql = readFileSync(targetFile, "utf8");
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("--"));

    for (const stmt of statements) {
      await db.execute(stmt);
    }

    console.log(
      `[backup] Restauración completada: ${statements.length} sentencias ejecutadas.`,
    );
  } finally {
    client.close();
  }
}

const command = process.argv[2];

switch (command) {
  case "backup":
    runBackup().catch((error) => {
      console.error("[backup] Error:", error);
      process.exit(1);
    });
    break;
  case "restore":
    runRestore(process.argv[3]).catch((error) => {
      console.error("[backup] Error:", error);
      process.exit(1);
    });
    break;
  case "list":
    runList();
    break;
  default:
    console.log(
      "Uso: node scripts/backup-restore.mjs <backup|restore|list> [archivo.sql]",
    );
    process.exit(1);
}
