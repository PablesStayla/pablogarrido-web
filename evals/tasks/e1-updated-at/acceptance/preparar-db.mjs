// Prepara la base de aceptación como una base de producción ya en uso:
// aplica SOLO las migraciones base (las anteriores a esta tarea, embebidas
// en `base-migraciones/`) y luego inserta filas históricas. Así, al primer
// arranque, el clon aplica su migración nueva sobre datos existentes —el
// escenario real de Turso—, donde `ALTER TABLE … ADD … NOT NULL` (sin
// default o con default de expresión) falla y una recreación sin relleno
// también. La preparación no depende del estado del clon ni de la red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const carpetaDatos = path.join(raiz, "data");
const archivoDb = path.join(carpetaDatos, "acceptance.db");
const migracionesBase = path.join(raiz, "acceptance", "base-migraciones");

const FILAS_HISTORICAS = [
  "INSERT INTO education (period, degree, school, note, sort_order) " +
    "VALUES ('2016', 'Especialidad en Procesos Hidrometalúrgicos (registro precargado)', " +
    "'Universidad de Concepción', '', 90)",
  "INSERT INTO languages (name, level, sort_order) " +
    "VALUES ('Alemán (registro precargado)', 'A2', 90)",
  "INSERT INTO skills (kind, name, sort_order) " +
    "VALUES ('software', 'METSIM (registro precargado)', 90)",
];

export async function prepararBaseDeAceptacion() {
  for (const archivo of ["acceptance.db", "acceptance.db-wal", "acceptance.db-shm"]) {
    const objetivo = path.resolve(carpetaDatos, archivo);
    if (path.dirname(objetivo) !== carpetaDatos) {
      throw new Error(`Ruta de prueba inválida: ${archivo}`);
    }
    fs.rmSync(objetivo, { force: true });
  }
  fs.mkdirSync(carpetaDatos, { recursive: true });

  if (!fs.existsSync(path.join(migracionesBase, "meta", "_journal.json"))) {
    throw new Error("fixture ausente: no está acceptance/base-migraciones/");
  }

  const client = createClient({ url: `file:${archivoDb}` });
  try {
    await migrate(drizzle(client), { migrationsFolder: migracionesBase });
    await client.batch(FILAS_HISTORICAS, "write");

    // Autoverificación del fixture: solo las 3 migraciones base, una fila
    // por zona histórica y ninguna columna de fecha todavía. Experiencia se
    // deja vacía a propósito: la semilla la puebla en el arranque y el flujo
    // de edición de la aceptación usa esa fila.
    const revisiones = [
      ["migraciones base", "SELECT count(*) AS n FROM __drizzle_migrations", 3],
      ["education", "SELECT count(*) AS n FROM education", 1],
      ["languages", "SELECT count(*) AS n FROM languages", 1],
      ["skills", "SELECT count(*) AS n FROM skills", 1],
      ["experience", "SELECT count(*) AS n FROM experience", 0],
    ];
    for (const [nombre, consulta, esperado] of revisiones) {
      const resultado = await client.execute(consulta);
      const n = Number(resultado.rows[0]?.n);
      if (n !== esperado) {
        throw new Error(`fixture inconsistente: ${nombre} → ${n} (esperado ${esperado})`);
      }
    }
    for (const tabla of ["experience", "education", "languages", "skills"]) {
      const columnas = await client.execute(`PRAGMA table_info(${tabla})`);
      const fecha = columnas.rows.find((columna) =>
        /updated|modified|fecha/i.test(String(columna.name)),
      );
      if (fecha) {
        throw new Error(`fixture inconsistente: ${tabla} ya trae ${String(fecha.name)}`);
      }
    }
  } finally {
    client.close();
  }
  console.log("[aceptación] base preparada: 3 migraciones base + filas históricas");
}
