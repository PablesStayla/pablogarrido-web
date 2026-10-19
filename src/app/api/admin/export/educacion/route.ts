import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllEducation } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const education = await adminAllEducation();

  const rows = education.map((e) => ({
    id: e.id,
    período: e.period,
    título: e.degree,
    institución: e.school,
    nota: e.note,
    orden: e.sortOrder,
  }));

  return csvResponse(rows, "educacion.csv");
}
