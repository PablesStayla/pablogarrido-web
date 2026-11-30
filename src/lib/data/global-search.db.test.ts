import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { education, experience, messages, projects } from "@/db/schema";
import { makeTestDb } from "@/lib/test-db";
import { globalSearch } from "./global-search";

describe.skipIf(!process.env.TEST_DATABASE_URL)("globalSearch contra BD real", () => {
  let db: Awaited<ReturnType<typeof makeTestDb>>["db"];
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    const test = await makeTestDb();
    db = test.db;
    cleanup = test.cleanup;
  });
  afterEach(async () => {
    await cleanup();
  });

  it("busca sin distinguir mayúsculas en varias secciones y respeta el orden de secciones", async () => {
    await db.insert(projects).values({
      title: "Simulador de flotación",
      category: "Modelamiento",
      year: "2025",
      summary: "Cinética de flotación de cobre",
      tags: ["cobre"],
    });
    await db.insert(experience).values({
      period: "2024",
      role: "Metalurgista",
      company: "Planta Cobre Norte",
      highlights: ["balance"],
    });
    await db.insert(education).values({ period: "2020", degree: "Ingeniería", school: "USACH" });
    await db.insert(messages).values({ name: "Ana", email: "ana@example.com", body: "Hola" });

    const hits = await globalSearch(db, "COBRE");

    expect(hits.map((hit) => hit.entity)).toEqual(["Proyecto", "Experiencia"]);
    expect(hits[0].title).toBe("Simulador de flotación");
  });

  it("excluye registros en la papelera y limita a 5 por sección", async () => {
    await db.insert(projects).values(
      Array.from({ length: 7 }, (_, i) => ({
        title: `Cobre ${i}`,
        category: "Minería",
        year: "2025",
        summary: "",
        tags: [],
        deletedAt: i === 0 ? new Date() : null,
      })),
    );

    const hits = await globalSearch(db, "cobre");

    expect(hits).toHaveLength(5);
    expect(hits.map((hit) => hit.title)).not.toContain("Cobre 0");
  });

  it("una consulta en blanco devuelve vacío", async () => {
    expect(await globalSearch(db, "  ")).toEqual([]);
  });
});
