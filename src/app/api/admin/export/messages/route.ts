import { NextResponse } from "next/server";
import { csvResponse, verifyAdminExport } from "@/lib/admin/export-auth";
import { adminAllMessages } from "@/lib/data";

export async function GET() {
  const auth = await verifyAdminExport();
  if (!auth) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const messages = await adminAllMessages();

  const rows = messages.map((m) => ({
    id: m.id,
    nombre: m.name,
    correo: m.email,
    cuerpo: m.body,
    leído: m.read ? "sí" : "no",
    creado_en: m.createdAt.toISOString(),
  }));

  return csvResponse(rows, "mensajes.csv");
}
