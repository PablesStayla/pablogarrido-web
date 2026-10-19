import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllCourses } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const courses = await adminAllCourses();

  const rows = courses.map((c) => ({
    id: c.id,
    título: c.title,
    slug: c.slug,
    resumen: c.summary,
    precio_clp: c.priceClp,
    estado: c.status,
    orden: c.sortOrder,
  }));

  return csvResponse(rows, "cursos.csv");
}
