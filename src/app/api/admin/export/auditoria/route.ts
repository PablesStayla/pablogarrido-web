import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { adminAuditLog, adminSessionEpoch } from "@/lib/data";

function csvEscape(value: string) {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const epoch = await adminSessionEpoch(session.email);
  if (epoch === null || epoch !== session.epoch) {
    return new NextResponse("Sesión revocada", { status: 401 });
  }

  const { rows } = await adminAuditLog({ page: 1 });

  const lines = [
    ["fecha", "usuario", "acción", "entidad", "detalle"].join(","),
    ...rows.map((e) =>
      [
        e.createdAt.toISOString(),
        csvEscape(e.userEmail),
        csvEscape(e.action),
        csvEscape(e.entity),
        csvEscape(e.detail || "").replace(/\n/g, " "),
      ].join(","),
    ),
  ];

  const csv = lines.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="auditoria-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
