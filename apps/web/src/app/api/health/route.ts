import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Sondeo de salud para monitoreo externo (uptime) y verificaciones post-deploy.
 * Responde 200 con { ok: true, db: "up" } si la app y la base responden, o 503
 * en caso contrario. No filtra detalles del error ni datos de la base.
 * Sin autenticación a propósito: expone solo un booleano.
 */
export async function GET() {
  try {
    const db = await getDb();
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: "up" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", msg: "health check failed", err: String(error) }),
    );
    return Response.json(
      { ok: false, db: "down" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
