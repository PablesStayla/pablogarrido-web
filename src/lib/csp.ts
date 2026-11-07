/**
 * Content-Security-Policy con nonce por petición.
 *
 * Módulo sin dependencias de Node/Edge: lo usan los proxies de ambas apps
 * (middleware de Next 16) y las páginas que inyectan scripts inline (JSON-LD,
 * script anti-parpadeo), que leen el nonce vía `x-nonce` en `headers()`.
 *
 * Decisiones:
 * - Sin 'unsafe-inline' en script-src: todo script inline propio lleva nonce.
 * - Sin 'strict-dynamic': scripts externos solo desde 'self' (el sitio no carga
 *   scripts de terceros); el nonce cubre el runtime de Next y React hidrata
 *   chunks servidos desde 'self'.
 * - style-src mantiene 'unsafe-inline': Tailwind y los atributos style de
 *   React lo requieren; es la postura recomendada por las guías de Next.
 */

const DIRECTIVES = [
  "default-src 'self'",
  // el nonce se interpola en buildCsp
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
];

/** Nonce aleatorio de 128 bits, válido para CSP (base64). */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** CSP completa para el nonce dado. Estable e inyectable para pruebas. */
export function buildCsp(nonce: string): string {
  return DIRECTIVES.map((directive) =>
    directive === "script-src 'self'" ? `script-src 'self' 'nonce-${nonce}'` : directive,
  ).join("; ");
}
