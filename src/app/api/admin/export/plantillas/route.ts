import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllTemplates } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const templates = await adminAllTemplates();

  const rows = templates.map((t) => ({
    id: t.id,
    título: t.title,
    slug: t.slug,
    descripción: t.descriptionMd,
    precio_clp: t.priceClp,
    archivo: t.fileName,
    estado: t.status,
    orden: t.sortOrder,
  }));

  return csvResponse(rows, "plantillas.csv");
}
