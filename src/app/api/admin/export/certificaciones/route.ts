import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllCertifications } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const certifications = await adminAllCertifications();

  const rows = certifications.map((c) => ({
    id: c.id,
    nombre: c.name,
    orden: c.sortOrder,
  }));

  return csvResponse(rows, "certificaciones.csv");
}
