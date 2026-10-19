import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { adminAllMessages, adminSessionEpoch } from "@/lib/data";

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

  const messages = await adminAllMessages();

  const lines = [
    ["id", "nombre", "correo", "cuerpo", "leído", "creado en"].join(","),
    ...messages.map((m) =>
      [
        m.id,
        csvEscape(m.name),
        csvEscape(m.email),
        csvEscape(m.body),
        m.read ? "sí" : "no",
        m.createdAt.toISOString(),
      ].join(","),
    ),
  ];

  const csv = lines.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mensajes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
