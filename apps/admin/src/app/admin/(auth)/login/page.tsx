import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { SESSION_COOKIE, type SessionPayload, verifySessionToken } from "@/lib/auth";
import { adminSessionEpoch } from "@/lib/data";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  robots: { index: false },
};

/**
 * El estado de la sesión se decide aquí y no en el proxy (Edge, sin BD):
 * con una sesión vigente (epoch al día) se salta al panel; con una sesión
 * revocada (firma válida, epoch obsoleto) se muestra el formulario para
 * volver a entrar. Si la BD no responde, se muestra el login — nunca se
 * concede acceso al panel.
 */
async function sesionVigente(session: SessionPayload): Promise<boolean> {
  try {
    const epoch = await adminSessionEpoch(session.email);
    return epoch !== null && epoch === session.epoch;
  } catch {
    return false;
  }
}

async function hasActiveSession(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const session = await verifySessionToken(token);
  return session ? sesionVigente(session) : false;
}

function safeAdminTarget(from?: string): string {
  return typeof from === "string" && from.startsWith("/admin") ? from : "/admin";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  if (await hasActiveSession()) redirect("/admin");

  const { from } = await searchParams;
  // La variable solo existe en el servidor (admin); nunca se expone al cliente.
  const mfaEnabled = Boolean(process.env.ADMIN_TOTP_SECRET);

  return <LoginForm from={safeAdminTarget(from)} mfaEnabled={mfaEnabled} />;
}
