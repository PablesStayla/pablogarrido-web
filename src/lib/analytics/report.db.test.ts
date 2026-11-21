import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { analyticsEvents } from "@/db/schema";
import { makeTestDb } from "@/lib/test-db";
import { getAnalyticsReport } from "./report";

type Evento = typeof analyticsEvents.$inferInsert;

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "getAnalyticsReport: agregación contra BD real",
  () => {
    let db: Db;
    let cleanup: () => Promise<void>;

    beforeEach(async () => {
      const test = await makeTestDb();
      db = test.db;
      cleanup = test.cleanup;
    });
    afterEach(async () => {
      await cleanup();
    });

    const AHORA = Date.UTC(2026, 10, 13, 15, 0, 0);
    const DIA = 86_400_000;
    // Cada evento nace un minuto antes que el anterior: los CTE de entrada y
    // salida necesitan timestamps distintos dentro de una misma sesión.
    let minuto = 20;
    const evento = (over: Partial<Evento> = {}): Evento => {
      minuto -= 1;
      return {
        id: randomUUID(),
        visitorId: "v1",
        sessionId: "s1",
        pageId: "p1",
        name: "pageview",
        path: "/",
        device: "desktop",
        browser: "chrome",
        createdAt: AHORA - minuto * 60_000,
        updatedAt: AHORA - minuto * 60_000,
        ...over,
      };
    };

    async function sembrar() {
      await db.insert(analyticsEvents).values([
        // Sesión s1: LinkedIn con campaña, avanza hasta el fondo de /proyectos.
        evento({
          visitorId: "v1",
          sessionId: "s1",
          source: "linkedin.com",
          campaign: "reclutador-a",
          activeSeconds: 10,
        }),
        evento({
          visitorId: "v1",
          sessionId: "s1",
          path: "/proyectos",
          source: "linkedin.com",
          campaign: "reclutador-a",
          activeSeconds: 20,
          scrollDepth: 80,
        }),
        evento({
          visitorId: "v1",
          sessionId: "s1",
          name: "email_click",
          path: "/proyectos",
          source: "linkedin.com",
          campaign: "reclutador-a",
        }),
        // Sesión s2: buscador, descarga el CV.
        evento({
          visitorId: "v2",
          sessionId: "s2",
          path: "/cv",
          source: "www.google.com",
          activeSeconds: 5,
        }),
        evento({ visitorId: "v2", sessionId: "s2", name: "cv_download", path: "/cv" }),
        // Sesión s3: directa, envía el formulario y sigue activa (live).
        evento({
          visitorId: "v3",
          sessionId: "s3",
          source: "Directo",
          activeSeconds: 30,
          updatedAt: AHORA - 60_000,
        }),
        evento({ visitorId: "v3", sessionId: "s3", name: "contact_success", path: "/contacto" }),
        // Sección, rendimiento y error de cliente.
        evento({ visitorId: "v1", sessionId: "s1", name: "section_view", label: "contacto" }),
        evento({
          visitorId: "v2",
          sessionId: "s2",
          name: "performance",
          label: "LCP",
          value: 2000,
        }),
        evento({
          visitorId: "v3",
          sessionId: "s3",
          name: "performance",
          label: "LCP",
          value: 4000,
        }),
        evento({ visitorId: "v2", sessionId: "s2", name: "performance", label: "CLS", value: 0.2 }),
        evento({ visitorId: "v2", sessionId: "s2", name: "client_error", label: "javascript" }),
        // Una vista del periodo anterior y otra fuera de ambos periodos.
        evento({ visitorId: "v4", sessionId: "s4", createdAt: AHORA - 8 * DIA }),
        evento({ visitorId: "v5", sessionId: "s5", createdAt: AHORA - 30 * DIA }),
      ]);
    }

    it("agrega vistas, embudo, campañas, canales y vitals del periodo", async () => {
      await sembrar();
      const r = await getAnalyticsReport(7, AHORA, db);

      expect(r.current).toMatchObject({ views: 4, visitors: 3, sessions: 3 });
      expect(r.averageSeconds).toBe(16.25);
      expect(r.previous.views).toBe(1);

      expect(r.funnel.map((paso) => paso.sessions)).toEqual([3, 1, 2, 1]);
      expect(r.funnel[1].pctOfFirst).toBeCloseTo(33.33, 1);
      expect(r.campaigns).toEqual([
        { label: "reclutador-a", value: 2, sessions: 1, conversions: 1, rate: 100 },
      ]);
      expect(r.channels[0]).toEqual({ label: "LinkedIn", value: 2, sessions: 1 });
      expect(r.channels).toHaveLength(3);
      expect(r.channels).toEqual(
        expect.arrayContaining([
          { label: "Buscadores", value: 1, sessions: 1 },
          { label: "Directo", value: 1, sessions: 1 },
        ]),
      );

      expect(r.vitals.find((vital) => vital.label === "LCP")).toEqual({
        label: "LCP",
        samples: 2,
        p75: 4000,
      });
      expect(r.vitals.find((vital) => vital.label === "INP")).toEqual({
        label: "INP",
        samples: 0,
        p75: null,
      });
      expect(r.vitalSampleCapped).toBe(false);

      expect(r.engagementRate).toBeCloseTo(66.67, 1);
      expect(r.conversionRate).toBe(100);
      expect(r.live).toBe(1);
      expect(r.errors).toBe(1);
      expect(r.sections).toEqual([{ label: "contacto", value: 1 }]);
      expect(r.actions).toHaveLength(3);
      expect(r.entries).toEqual([
        { label: "/", value: 2 },
        { label: "/cv", value: 1 },
      ]);
      expect(r.exits).toEqual(
        expect.arrayContaining([
          { label: "/", value: 1 },
          { label: "/cv", value: 1 },
          { label: "/proyectos", value: 1 },
        ]),
      );
      expect(r.scrollmap.find((fila) => fila.path === "/proyectos")).toMatchObject({
        views: 1,
        s75: 1,
      });
      expect(r.daily.reduce((total, dia) => total + dia.views, 0)).toBe(4);
      expect(r.daily.at(-1)).toMatchObject({ views: 4 });
    });

    it("devuelve ceros y tasas nulas cuando no hay eventos", async () => {
      const r = await getAnalyticsReport(7, AHORA, db);

      expect(r.current).toMatchObject({ views: 0, visitors: 0, sessions: 0 });
      expect(r.engagementRate).toBeNull();
      expect(r.conversionRate).toBeNull();
      expect(r.averageSeconds).toBeNull();
      expect(r.funnel.every((paso) => paso.pctOfFirst === null)).toBe(true);
      expect(r.daily.length).toBeGreaterThan(0);
      expect(r.daily.every((dia) => dia.views === 0)).toBe(true);
      expect(r.campaigns).toEqual([]);
      expect(r.channels).toEqual([]);
      expect(r.vitals.find((vital) => vital.label === "LCP")?.p75).toBeNull();
    });
  },
);
