import { jwtVerify, SignJWT } from "jose";

/**
 * Sesiones con JWT firmado (HS256) guardado en cookie HttpOnly.
 * Este módulo es compatible con el runtime Edge (middleware) y Node:
 * no importa nada de Node.js ni de la base de datos.
 */

export const SESSION_COOKIE = "__Host-pk_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 días

export type SessionPayload = {
  email: string;
  name: string;
  /** Contador de revocación: debe coincidir con users.session_epoch. */
  epoch: number;
};

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  // En producción, fallar ruidosamente si falta el secreto: usar el valor por
  // defecto permitiría falsificar sesiones a cualquiera que lea el código.
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET no está definida. Configúrala en el entorno de producción (ver DEPLOY.md).",
    );
  }
  return new TextEncoder().encode(secret ?? "secreto-de-desarrollo-cambiar-en-produccion");
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ email: payload.email, name: payload.name, epoch: payload.epoch })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.epoch !== "number"
    ) {
      return null;
    }
    return { email: payload.email, name: payload.name, epoch: payload.epoch };
  } catch {
    return null;
  }
}

/**
 * Prefijo __Host- (RFC 6265bis): el navegador exige Secure + Path=/ + sin
 * Domain, impidiendo que otro host del dominio pise la cookie. secure: true
 * siempre: localhost es contexto seguro en Chrome/Firefox, así que el login de
 * desarrollo sigue funcionando en http://localhost.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: true,
  maxAge: SESSION_MAX_AGE,
  path: "/",
};
