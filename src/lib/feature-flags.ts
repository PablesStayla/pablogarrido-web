/**
 * Feature flags para el panel de administración.
 * Los flags se leen de variables de entorno con prefijo `FF_` o de un mapa estático de fallback.
 *
 * Ejemplo de variable de entorno: `FF_ADMIN_SOFT_DELETE=true`
 */
const STATIC_FLAGS: Record<string, boolean> = {
  "admin.soft-delete": true,
  "admin.webhooks": false,
  "admin.api-versioning": false,
  "admin.rate-limiting-granular": true,
  "admin.openapi": false,
  "admin.backup-restore": false,
};

function envKey(flag: string): string {
  return `FF_${flag.toUpperCase().replace(/\./g, "_")}`;
}

/**
 * Indica si una feature flag está habilitada.
 * Prioridad: variable de entorno `FF_<FLAG>` > mapa estático > `false`.
 */
export function isFeatureEnabled(flag: string): boolean {
  if (typeof process !== "undefined" && process.env) {
    const envVal = process.env[envKey(flag)];
    if (envVal !== undefined) {
      return envVal === "1" || envVal.toLowerCase() === "true";
    }
  }
  return STATIC_FLAGS[flag] ?? false;
}

/**
 * Lista todas las feature flags y su estado actual.
 * Útil para paneles de administración y diagnóstico.
 */
export function listFeatureFlags(): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const flag of Object.keys(STATIC_FLAGS)) {
    result[flag] = isFeatureEnabled(flag);
  }
  return result;
}
