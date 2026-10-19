import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllLanguages } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const languages = await adminAllLanguages();

  const rows = languages.map((l) => ({
    id: l.id,
    idioma: l.name,
    nivel: l.level,
    orden: l.sortOrder,
  }));

  return csvResponse(rows, "idiomas.csv");
}
