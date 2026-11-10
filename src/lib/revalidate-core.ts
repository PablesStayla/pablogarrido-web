import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Invalidación de caché entre el panel admin y el sitio público (dos
 * despliegues Vercel separados). El panel, tras cada mutación, firma el
 * cuerpo con HMAC-SHA256 (`x-revalidate-signature`) y llama a
 * `POST /api/revalidate` en el sitio. Este módulo es PURO (sin Next ni BD)
 * para poder probarlo fuera de un request real.
 */

export const WEB_CACHE_TAGS = [
  "settings",
  "projects",
  "experience",
  "education",
  "certifications",
  "skills",
  "languages",
  "courses",
] as const;

export type WebCacheTag = (typeof WEB_CACHE_TAGS)[number];

const KNOWN = new Set<string>(WEB_CACHE_TAGS);

export function isWebCacheTag(value: unknown): value is WebCacheTag {
  return typeof value === "string" && KNOWN.has(value);
}

/** Firma HMAC-SHA256 hex del cuerpo crudo (mismo cálculo en ambos extremos). */
export function signRevalidateBody(secret: string, rawBody: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

/** Comparación en tiempo constante; exige longitud idéntica (firma hex). */
export function verifyRevalidateSignature(
  secret: string,
  rawBody: string,
  signature: string,
): boolean {
  const expected = signRevalidateBody(secret, rawBody);
  if (signature.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(signature, "utf8"), Buffer.from(expected, "utf8"));
}

export type RevalidatePayload = { tags: WebCacheTag[] };

/** Normaliza y filtra el cuerpo; devuelve null si no queda ninguna etiqueta conocida. */
export function parseRevalidatePayload(rawBody: string): RevalidatePayload | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return null;
  }
  const candidate = (parsed as { tags?: unknown } | null)?.tags;
  if (!Array.isArray(candidate)) return null;
  const tags = [...new Set(candidate.filter(isWebCacheTag))];
  return tags.length > 0 ? { tags } : null;
}
