import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllProjects } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const projects = await adminAllProjects();

  const rows = projects.map((p) => ({
    id: p.id,
    titulo: p.title,
    categoria: p.category,
    año: p.year,
    resumen: p.summary,
    etiquetas: p.tags.join(" | "),
    destacado: p.featured ? "sí" : "no",
    orden: p.sortOrder,
  }));

  return csvResponse(rows, "proyectos.csv");
}
