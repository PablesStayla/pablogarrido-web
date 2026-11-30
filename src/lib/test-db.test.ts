import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MIGRACIONES_APLICADAS, MIGRACIONES_EXCLUIDAS, sentenciasDe } from "./test-db";

describe("test-db: las migraciones del esquema aislado", () => {
  it("cubren todo el diario de drizzle: cada migración se aplica o se excluye a propósito", () => {
    const diario = JSON.parse(
      readFileSync(path.join(process.cwd(), "drizzle", "meta", "_journal.json"), "utf8"),
    ) as { entries: Array<{ tag: string }> };
    const publicadas = diario.entries.map((entrada) => entrada.tag);
    const conocidas = [...MIGRACIONES_APLICADAS, ...MIGRACIONES_EXCLUIDAS];
    // Si falla: una migración nueva debe agregarse a MIGRACIONES_APLICADAS (o, si
    // necesita roles de Supabase, a MIGRACIONES_EXCLUIDAS) en src/lib/test-db.ts.
    expect([...conocidas].sort()).toEqual([...publicadas].sort());
    expect(new Set(conocidas).size).toBe(conocidas.length);
  });

  it("se aplican en el orden del diario", () => {
    const diario = JSON.parse(
      readFileSync(path.join(process.cwd(), "drizzle", "meta", "_journal.json"), "utf8"),
    ) as { entries: Array<{ tag: string }> };
    const orden = diario.entries.map((entrada) => entrada.tag);
    const posiciones = MIGRACIONES_APLICADAS.map((tag) => orden.indexOf(tag));
    expect(posiciones).toEqual([...posiciones].sort((a, b) => a - b));
  });
});

describe("sentenciasDe", () => {
  it("separa por breakpoint, recorta y descarta vacías", () => {
    expect(sentenciasDe("  A;  --> statement-breakpoint\n\n--> statement-breakpoint B;\n")).toEqual(
      ["A;", "B;"],
    );
  });

  it("descarta toda sentencia que nombre los roles pegm_web o pegm_admin", () => {
    const origen = [
      'CREATE TABLE "t" ("id" serial);',
      'GRANT SELECT ON "t" TO pegm_web;',
      'CREATE POLICY p ON "t" TO pegm_admin USING (true);',
      "GRANT USAGE ON SCHEMA public TO pegm_web, pegm_admin;",
      'ALTER TABLE "t" ADD COLUMN "pegm_webhook" text;',
    ].join("\n--> statement-breakpoint\n");
    expect(sentenciasDe(origen)).toEqual([
      'CREATE TABLE "t" ("id" serial);',
      'ALTER TABLE "t" ADD COLUMN "pegm_webhook" text;',
    ]);
  });

  it("ninguna migración aplicada manda al servidor sentencias con roles de Supabase", () => {
    for (const tag of MIGRACIONES_APLICADAS) {
      const source = readFileSync(path.join(process.cwd(), "drizzle", `${tag}.sql`), "utf8");
      for (const sentencia of sentenciasDe(source)) {
        expect(sentencia, tag).not.toMatch(/\b(pegm_(web|admin)|anon|authenticated)\b/);
      }
    }
  });
});
