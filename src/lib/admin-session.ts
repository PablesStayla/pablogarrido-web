import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, type SessionPayload, verifySessionToken } from "@/lib/auth";
import { adminSessionEpoch } from "@/lib/data";

/**
 * Guard de sesión para Server Actions y datos de administración (runtime Node).
 * Además de la firma del JWT, exige que el epoch del token coincida con el de
 * la cuenta: el cambio de contraseña revoca así, de verdad, toda sesión previa
 * (el proxy Edge no puede consultar la BD; este guard sí).
 */
/** Sesión firmada de la cookie, o null si falta o no verifica. */
async function sesionDeCookie(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? await verifySessionToken(token) : null;
}

/**
 * Epoch vigente de la cuenta, memorizado por petición: el layout y la página
 * validan la sesión en la misma renderización y antes hacían la misma consulta
 * dos (o más) veces. `cache` solo memoiza dentro de una petición de servidor;
 * entre peticiones siempre se vuelve a consultar, así que la revocación sigue
 * siendo inmediata.
 */
const epochDeCuenta = cache(adminSessionEpoch);

export async function requireAdminSession(): Promise<SessionPayload> {
  const session = await sesionDeCookie();
  if (!session) throw new Error("No autorizado");

  const epoch = await epochDeCuenta(session.email);
  if (epoch === null || epoch !== session.epoch) throw new Error("No autorizado");

  return session;
}

/**
 * Guard para páginas del panel: los layouts no se re-ejecutan en navegación
 * suave, así que cada página exige aquí una sesión vigente antes de leer
 * datos (el layout solo cubre la carga completa). Si no la hay, redirige al
 * login en lugar de lanzar.
 */
export async function requireAdminPage(): Promise<SessionPayload> {
  try {
    return await requireAdminSession();
  } catch {
    redirect("/admin/login");
  }
}
