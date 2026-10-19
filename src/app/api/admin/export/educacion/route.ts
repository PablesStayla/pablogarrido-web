import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllEducation } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if ("error" in auth) return auth;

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
