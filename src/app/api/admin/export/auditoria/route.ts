import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAuditLog } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const { rows: auditRows } = await adminAuditLog({ page: 1 });

  const rows = auditRows.map((e) => ({
    fecha: e.createdAt.toISOString(),
    usuario: e.userEmail,
    acción: e.action,
    entidad: e.entity,
    detalle: (e.detail || "").replace(/\n/g, " "),
  }));

  return csvResponse(rows, "auditoria.csv");
}
