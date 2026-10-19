import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllSkills } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if ("error" in auth) return auth;

  const skills = await adminAllSkills();

  const rows = skills.map((s) => ({
    id: s.id,
    tipo: s.kind,
    nombre: s.name,
    orden: s.sortOrder,
  }));

  return csvResponse(rows, "habilidades.csv");
}
