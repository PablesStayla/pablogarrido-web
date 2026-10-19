import { NextResponse } from "next/server";
import { getDb } from "@/db";
import * as t from "@/db/schema";

export const runtime = "nodejs";

export async function GET() {
  const start = Date.now();
  let dbStatus = "ok";
  let dbLatency = 0;

  try {
    const dbStart = Date.now();
    const db = await getDb();
    await db.select().from(t.settings).limit(1);
    dbLatency = Date.now() - dbStart;
  } catch {
    dbStatus = "error";
  }

  const memory = process.memoryUsage();
  const latency = Date.now() - start;

  const healthy = dbStatus === "ok";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      latencyMs: latency,
      checks: {
        database: {
          status: dbStatus,
          latencyMs: dbLatency,
        },
      },
      version: process.env.npm_package_version ?? "0.1.0",
      memory: {
        rss: Math.round(memory.rss / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        external: Math.round(memory.external / 1024 / 1024),
      },
    },
    healthy ? { status: 200 } : { status: 503 },
  );
}
