import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllExperience } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const experience = await adminAllExperience();

  const rows = experience.map((e) => ({
    id: e.id,
    período: e.period,
    cargo: e.role,
    empresa: e.company,
    logros: e.highlights.join(" | "),
    orden: e.sortOrder,
  }));

  return csvResponse(rows, "experiencia.csv");
}
