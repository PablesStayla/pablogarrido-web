import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { analyticsEvents } from "@/db/schema";
import { purgeOldAnalyticsEvents } from "./purge-analytics";
import { makeTestDb } from "./test-db";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "purgeOldAnalyticsEvents: retención contra BD real",
  () => {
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

    const DAY = 24 * 60 * 60 * 1000;
    const event = (id: string, createdAt: number) => ({
      id,
      visitorId: "visitor",
      sessionId: "session",
      pageId: "page",
      name: "page_view",
      path: "/",
      device: "desktop",
      browser: "chrome",
      createdAt,
      updatedAt: createdAt,
    });

    it("borra únicamente los eventos más viejos que la retención", async () => {
      const now = Date.now();
      await db
        .insert(analyticsEvents)
        .values([
          event("old-1", now - 120 * DAY),
          event("old-2", now - 91 * DAY),
          event("fresh", now - 30 * DAY),
        ]);

      const deleted = await purgeOldAnalyticsEvents(90, db);
      expect(deleted).toBe(2);

      const remaining = await db.select({ id: analyticsEvents.id }).from(analyticsEvents);
      expect(remaining.map((r) => r.id)).toEqual(["fresh"]);
    });

    it("no borra nada dentro de la ventana de retención", async () => {
      const now = Date.now();
      await db.insert(analyticsEvents).values([event("fresh-1", now - DAY), event("fresh-2", now)]);
      const deleted = await purgeOldAnalyticsEvents(90, db);
      expect(deleted).toBe(0);
    });
  },
);
