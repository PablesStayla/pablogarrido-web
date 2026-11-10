import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aiSuggestions, projects, settings } from "@/db/schema";
import {
  applySuggestion,
  collectContentSnapshot,
  countPendingSuggestions,
  generateAiSuggestions,
  listSuggestions,
  rejectSuggestion,
} from "./ai-suggestions";
import { makeTestDb } from "./test-db";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "asistente editorial IA: ciclo de vida contra BD real",
  () => {
    let db: Awaited<ReturnType<typeof makeTestDb>>["db"];
    let cleanup: () => Promise<void>;

    beforeEach(async () => {
      const test = await makeTestDb();
      db = test.db;
      cleanup = test.cleanup;
      await db.insert(settings).values({
        id: 1,
        name: "Pablo Garrido",
        title: "Ingeniero Metalúrgico",
        tagline: "Tagline original",
        location: "Concepción",
        email: "p@example.com",
        linkedin: "",
        github: "",
        availability: "Disponible",
        aboutHeading: "Hola",
        aboutP1: "p1",
        aboutP2: "p2",
        aboutP3: "p3",
      });
      await db.insert(projects).values({
        title: "Dashboard flotación",
        category: "Analítica",
        year: "2025",
        summary: "Resumen original del proyecto.",
        tags: ["power-bi"],
        sortOrder: 0,
      });
    });
    afterEach(async () => {
      await cleanup();
    });

    const llmPayload = [
      {
        kind: "copy",
        target: "projects",
        targetId: 1,
        field: "summary",
        title: "Resumen orientado a impacto",
        rationale: "El valor actual no explica el resultado",
        suggestedValue:
          "Reducción del 18% en tiempos de análisis metalúrgico con un dashboard en Power BI.",
      },
      {
        kind: "seo",
        target: "settings",
        targetId: 1,
        field: "tagline",
        title: "Tagline con propuesta medible",
        rationale: "Mejora claridad para visitantes y buscadores",
        suggestedValue: "Decisiones metalúrgicas con datos.",
      },
    ];

    function fakeFetch(payload: unknown, ok = true): typeof fetch {
      return (async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }),
          { status: ok ? 200 : 500, headers: { "Content-Type": "application/json" } },
        )) as unknown as typeof fetch;
    }

    it("el snapshot incluye ajustes y proyectos publicados", async () => {
      const snapshot = await collectContentSnapshot(db);
      const keys = snapshot.map((entry) => `${entry.target}:${entry.targetId}:${entry.field}`);
      expect(keys).toContain("settings:1:tagline");
      expect(keys).toContain("projects:1:summary");
      const summary = snapshot.find((entry) => entry.field === "summary");
      expect(summary?.value).toBe("Resumen original del proyecto.");
    });

    it("generar inserta pendientes y no toca contenido", async () => {
      process.env.LLM_API_KEY = "test-key";
      const fetchImpl = fakeFetch(llmPayload);
      const result = await generateAiSuggestions(db, { fetchImpl });
      expect(result.configured).toBe(true);
      expect(result.created).toBe(2);
      const pending = await listSuggestions(db, { status: "pending" });
      expect(pending).toHaveLength(2);
      const [project] = await db.select().from(projects).where(eq(projects.id, 1));
      expect(project.summary).toBe("Resumen original del proyecto.");
    });

    it("generar deduplica contra pendientes existentes", async () => {
      process.env.LLM_API_KEY = "test-key";
      const fetchImpl = fakeFetch(llmPayload);
      await generateAiSuggestions(db, { fetchImpl });
      const second = await generateAiSuggestions(db, { fetchImpl });
      expect(second.created).toBe(0);
      expect(await countPendingSuggestions(db)).toBe(2);
    });

    it("sin clave no genera nada y lo reporta", async () => {
      delete process.env.LLM_API_KEY;
      delete process.env.AI_SUGGEST_API_KEY;
      const result = await generateAiSuggestions(db, { fetchImpl: fakeFetch(llmPayload) });
      expect(result.configured).toBe(false);
      expect(result.created).toBe(0);
    });

    it("aplicar actualiza el contenido y marca la sugerencia", async () => {
      process.env.LLM_API_KEY = "test-key";
      await generateAiSuggestions(db, { fetchImpl: fakeFetch(llmPayload) });
      const all = await listSuggestions(db, { status: "pending" });
      const target = all.find((suggestion) => suggestion.target === "settings") ?? all[0];
      const applied = await applySuggestion(db, target.id, "admin@example.com");
      expect(applied.ok).toBe(true);
      const [row] = await db.select().from(aiSuggestions).where(eq(aiSuggestions.id, target.id));
      expect(row.status).toBe("applied");
      expect(row.resolvedBy).toBe("admin@example.com");
      const [setting] = await db.select().from(settings).where(eq(settings.id, 1));
      if (target.target === "settings") {
        expect(setting.tagline).toBe("Decisiones metalúrgicas con datos.");
      }
    });

    it("aplicar con deriva marca la sugerencia stale y NO toca el contenido", async () => {
      process.env.LLM_API_KEY = "test-key";
      await generateAiSuggestions(db, { fetchImpl: fakeFetch(llmPayload) });
      const [pending] = await listSuggestions(db, { status: "pending" });
      // Un humano edita el campo después de generada la propuesta:
      if (pending.target === "projects") {
        await db
          .update(projects)
          .set({ summary: "Editado a mano." })
          .where(eq(projects.id, pending.targetId));
      } else {
        await db.update(settings).set({ tagline: "Editado a mano." }).where(eq(settings.id, 1));
      }
      const result = await applySuggestion(db, pending.id, "admin@example.com");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toBe("stale");
      const [row] = await db.select().from(aiSuggestions).where(eq(aiSuggestions.id, pending.id));
      expect(row.status).toBe("stale");
      const [project] = await db.select().from(projects).where(eq(projects.id, 1));
      if (pending.target === "projects") expect(project.summary).toBe("Editado a mano.");
    });

    it("descartar marca rejected y no toca contenido", async () => {
      process.env.LLM_API_KEY = "test-key";
      await generateAiSuggestions(db, { fetchImpl: fakeFetch(llmPayload) });
      const [pending] = await listSuggestions(db, { status: "pending" });
      const result = await rejectSuggestion(db, pending.id, "admin@example.com");
      expect(result.ok).toBe(true);
      const [row] = await db.select().from(aiSuggestions).where(eq(aiSuggestions.id, pending.id));
      expect(row.status).toBe("rejected");
    });
  },
);
