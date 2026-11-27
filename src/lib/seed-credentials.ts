/**
 * Credenciales del administrador inicial (semilla).
 *
 * En desarrollo/test valen los valores por defecto. En producción son
 * obligatorias vía entorno y se rechaza la contraseña por defecto
 * (misma filosofía fail-fast que AUTH_SECRET en src/lib/auth.ts).
 */
const DEFAULT_ADMIN_EMAIL = "admin@pablo.cl";
const DEFAULT_ADMIN_PASSWORD = "admin1234";

/**
 * Error de configuración de credenciales de semilla.
 * `src/db/index.ts` lo propaga sin capturar: en producción, un arranque
 * sin ADMIN_* configurados falla a propósito en vez de quedar degradado.
 */
export class SeedCredentialsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedCredentialsError";
  }
}

type Env = Record<string, string | undefined>;
type AdminCredentials = { email: string; password: string };

/** Correo normalizado como en el login; sin variables, los valores por defecto. */
function credencialesBase(env: Env): AdminCredentials {
  return {
    email: env.ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD,
  };
}

/** Una variable de solo espacios cuenta como ausente. */
function faltanCredenciales(env: Env): boolean {
  return !env.ADMIN_EMAIL?.trim() || !env.ADMIN_PASSWORD?.trim();
}

/** En producción: ambas variables definidas y nunca la contraseña por defecto. */
function assertCredencialesDeProduccion(env: Env, password: string): void {
  if (faltanCredenciales(env)) {
    throw new SeedCredentialsError(
      "En producción, ADMIN_EMAIL y ADMIN_PASSWORD son obligatorias para sembrar la base de datos. Defínelas en el entorno (Vercel → Settings → Environment Variables).",
    );
  }
  if (password === DEFAULT_ADMIN_PASSWORD) {
    throw new SeedCredentialsError(
      "En producción, ADMIN_PASSWORD no puede ser la contraseña por defecto. Define una contraseña única y larga.",
    );
  }
}

export function resolveInitialAdminCredentials(env: Env = process.env): AdminCredentials {
  const credenciales = credencialesBase(env);
  if (env.NODE_ENV === "production") assertCredencialesDeProduccion(env, credenciales.password);
  return credenciales;
}
