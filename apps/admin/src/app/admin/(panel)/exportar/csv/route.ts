import { desc } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { auditLog } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-session";
import { toCsv } from "@/lib/csv";
import { adminAllMessages, adminAllProjects, adminAllPurchases } from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExportEntity = "messages" | "sales" | "audit" | "projects";

function parseEntity(raw: string | null): ExportEntity | null {
  if (raw === "messages" || raw === "sales" || raw === "audit" || raw === "projects") {
    return raw;
  }
  return null;
}

async function buildMessagesCsv(): Promise<string> {
  const rows = await adminAllMessages();
  return toCsv(
    ["ID", "Fecha", "Nombre", "Correo", "Leído", "Mensaje"],
    rows.map((m) => [
      m.id,
      m.createdAt.toISOString(),
      m.name,
      m.email,
      m.read ? "Sí" : "No",
      m.body,
    ]),
  );
}

async function buildSalesCsv(): Promise<string> {
  const rows = await adminAllPurchases();
  return toCsv(
    ["ID", "Fecha", "Comprador", "Correo", "Estado", "Origen", "Monto CLP", "Pago MP", "Productos"],
    rows.map((s) => [
      s.id,
      s.createdAt.toISOString(),
      s.buyerName,
      s.buyerEmail,
      s.status,
      s.source,
      s.amountClp,
      s.mpPaymentId ?? "",
      s.items.map((i) => `${i.title} (${i.unitPriceClp})`).join(" | "),
    ]),
  );
}

async function buildAuditCsv(): Promise<string> {
  const db = await getDb();
  const rows = await db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(500);
  return toCsv(
    ["ID", "Fecha", "Usuario", "Evento", "Acción", "Entidad", "Detalle"],
    rows.map((r) => [
      r.id,
      r.createdAt.toISOString(),
      r.userEmail,
      r.event,
      r.action,
      r.entity,
      r.detail,
    ]),
  );
}

async function buildProjectsCsv(): Promise<string> {
  const rows = await adminAllProjects();
  return toCsv(
    ["ID", "Slug", "Título", "Categoría", "Año", "Estado", "Desarrollo", "Destacado", "Etiquetas"],
    rows.map((p) => [
      p.id,
      p.slug,
      p.title,
      p.category,
      p.year,
      p.status,
      p.developmentStatus,
      p.featured ? "Sí" : "No",
      p.tags.join(", "),
    ]),
  );
}

const BUILDERS: Record<ExportEntity, () => Promise<string>> = {
  messages: buildMessagesCsv,
  sales: buildSalesCsv,
  audit: buildAuditCsv,
  projects: buildProjectsCsv,
};

/** Exportación CSV segura (anti CSV-injection) de entidades administrativas. */
export async function GET(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }

  const entity = parseEntity(request.nextUrl.searchParams.get("entity"));
  if (!entity) {
    return Response.json({ error: "entidad inválida" }, { status: 400 });
  }

  const csv = await BUILDERS[entity]();
  const day = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="pablogarrido-${entity}-${day}.csv"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
