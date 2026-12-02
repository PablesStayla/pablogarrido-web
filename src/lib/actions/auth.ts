"use server";

import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { audit, purgeOldAuditLog } from "@/lib/audit";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifySessionToken,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { clientIp, consumeRateLimit, rateLimitKey, resetRateLimit } from "@/lib/rate-limit";
import { verifyTotp } from "@/lib/totp";
import { loginSchema } from "@/lib/validation";

export type LoginState = { error?: string };

type AuditEntry = Parameters<typeof audit>[0];

/** La auditoría nunca bloquea la respuesta. */
async function auditBestEffort(entry: AuditEntry): Promise<void> {
  try {
    await audit(entry);
  } catch {
    // best-effort
  }
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_PER_IP_ACCOUNT = 5;
/** Tope global por cuenta: frena fuerza bruta distribuida desde muchas IPs. */
const LOGIN_MAX_PER_ACCOUNT = 20;

/**
 * Límites de intentos de login (los fallos de Zod no cuentan):
 * - 5 por 15 min por (IP + correo);
 * - 20 por 15 min por correo, sin importar la IP. Bajo ataque distribuido el
 *   propio titular puede quedar bloqueado hasta 15 min: es el costo aceptado.
 */
type RateLimitOutcome = { limited: true } | { limited: false; keys: string[] };

async function consumeLoginRateLimit(email: string): Promise<RateLimitOutcome> {
  const headerList = await headers();
  const normalized = email.toLowerCase();
  const ipKey = rateLimitKey("login", `${clientIp(headerList)}:${normalized}`);
  const accountKey = rateLimitKey("login-account", normalized);
  try {
    if (!(await consumeRateLimit(ipKey, LOGIN_MAX_PER_IP_ACCOUNT, LOGIN_WINDOW_MS))) {
      return { limited: true };
    }
    if (!(await consumeRateLimit(accountKey, LOGIN_MAX_PER_ACCOUNT, LOGIN_WINDOW_MS))) {
      return { limited: true };
    }
  } catch {
    // Sin rate limit disponible (BD caída): el login fallará abajo con su propio error.
  }
  return { limited: false, keys: [ipKey, accountKey] };
}

type UserLookup =
  | { status: "ok"; user: { name: string; passwordHash: string; sessionEpoch: number } }
  | { status: "invalid" }
  | { status: "db-down" };

async function findVerifiedUser(email: string, password: string): Promise<UserLookup> {
  try {
    const db = await getDb();
    const user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
    if (user && (await verifyPassword(password, user.passwordHash))) {
      return { status: "ok", user };
    }
    return { status: "invalid" };
  } catch {
    return { status: "db-down" };
  }
}

/**
 * Segundo factor (TOTP) solo si el panel está configurado con ADMIN_TOTP_SECRET.
 * Se evalúa después de validar la contraseña: el código no revela información
 * sobre credenciales y el rate limit ya consumió un intento igual.
 */
async function verifyMfaIfConfigured(
  email: string,
  formData: FormData,
): Promise<LoginState | null> {
  const totpSecret = process.env.ADMIN_TOTP_SECRET;
  if (!totpSecret) return null;
  const totpCode = String(formData.get("totp") ?? "");
  if (verifyTotp(totpSecret, totpCode)) return null;
  await auditBestEffort({
    userEmail: email,
    action: "código TOTP incorrecto",
    entity: "sesión",
    detail: "segundo factor",
    event: "auth.mfa_failure",
  });
  return { error: "Código de verificación inválido." };
}

async function resetLoginRateLimit(keys: string[]): Promise<void> {
  try {
    await Promise.all(keys.map((key) => resetRateLimit(key)));
  } catch {
    // el reset es best-effort
  }
}

async function recordLoginSuccess(email: string): Promise<void> {
  try {
    await audit({
      userEmail: email,
      action: "inició sesión",
      entity: "sesión",
      event: "auth.login_success",
    });
    await purgeOldAuditLog();
  } catch {
    // la auditoría no debe bloquear el acceso
  }
}

type ParsedLogin =
  | { ok: true; email: string; password: string; from: string }
  | { ok: false; error: string };

function fieldString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function parseLoginForm(formData: FormData): ParsedLogin {
  const rawFrom = fieldString(formData, "from");
  const from = rawFrom.startsWith("/admin") ? rawFrom : "/admin";
  const parsed = loginSchema.safeParse({
    email: fieldString(formData, "email"),
    password: fieldString(formData, "password"),
  });
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { ok: false, error: firstIssue ? firstIssue.message : "Datos inválidos." };
  }
  return { ok: true, email: parsed.data.email, password: parsed.data.password, from };
}

type AuthenticatedAdmin = { name: string; sessionEpoch: number };

async function verifyCredentials(
  email: string,
  password: string,
): Promise<{ user: AuthenticatedAdmin } | LoginState> {
  const lookup = await findVerifiedUser(email, password);
  if (lookup.status === "db-down") {
    return { error: "La base de datos no está disponible." };
  }
  if (lookup.status === "invalid") {
    await auditBestEffort({
      userEmail: email,
      action: "intentó iniciar sesión",
      entity: "sesión",
      detail: "credenciales inválidas",
      event: "auth.login_failure",
    });
    return { error: "Credenciales inválidas." };
  }
  return { user: lookup.user };
}

async function issueAdminSession(
  email: string,
  user: AuthenticatedAdmin,
  rateKeys: string[],
): Promise<void> {
  await resetLoginRateLimit(rateKeys);
  await recordLoginSuccess(email);
  const token = await createSessionToken({
    email,
    name: user.name,
    epoch: user.sessionEpoch,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = parseLoginForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const rate = await consumeLoginRateLimit(parsed.email);
  if (rate.limited) {
    return { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." };
  }

  const verified = await verifyCredentials(parsed.email, parsed.password);
  if (!("user" in verified)) return verified;

  const mfaError = await verifyMfaIfConfigured(parsed.email, formData);
  if (mfaError) return mfaError;

  await issueAdminSession(parsed.email, verified.user, rate.keys);
  redirect(parsed.from);
}

export async function logout() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (session) {
    await auditBestEffort({
      userEmail: session.email,
      action: "cerró sesión",
      entity: "sesión",
      event: "auth.logout",
    });
  }
  // Sobrescribir con cookie caducada y los MISMOS atributos: `cookies().delete()`
  // no envía Secure ni Path=/, y el navegador rechaza borrar una cookie `__Host-`
  // sin esos atributos (el prefijo exige Secure + Path=/ + sin Domain).
  store.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  redirect("/admin/login");
}
