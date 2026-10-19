import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllCertifications } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if ("error" in auth) return auth;

  const certifications = await adminAllCertifications();

  const rows = certifications.map((c) => ({
    id: c.id,
    nombre: c.name,
    orden: c.sortOrder,
  }));

  return csvResponse(rows, "certificaciones.csv");
}
