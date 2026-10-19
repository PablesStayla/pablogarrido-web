import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllSkills } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const skills = await adminAllSkills();

  const rows = skills.map((s) => ({
    id: s.id,
    tipo: s.kind,
    nombre: s.name,
    orden: s.sortOrder,
  }));

  return csvResponse(rows, "habilidades.csv");
}
