/**
 * Correlación de peticiones: un identificador por petición que viaja en
 * `x-request-id` (cabecera de request y de respuesta) y se incluye en los logs
 * estructurados, para seguir una misma petición entre proxy, páginas, acciones
 * y registros de error de `web` y `admin`.
 *
 * Solo usa APIs disponibles en el runtime Edge (el proxy corre ahí).
 */

export const REQUEST_ID_HEADER = "x-request-id";

/** Formato aceptado de un id entrante: evita inyección en logs y cabeceras enormes. */
const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** Reutiliza el id entrante si es seguro; si no, genera uno nuevo. */
export function resolveRequestId(
  incoming: string | null | undefined,
  generate: () => string = () => crypto.randomUUID(),
): string {
  if (incoming && VALID_REQUEST_ID.test(incoming)) return incoming;
  return generate();
}

/** Lee el id de las cabeceras que entrega `onRequestError` (valores string o lista). */
export function requestIdFromHeaders(
  headers: Record<string, string | string[] | undefined> | undefined,
): string | undefined {
  const value = headers?.[REQUEST_ID_HEADER];
  const first = Array.isArray(value) ? value[0] : value;
  return first && VALID_REQUEST_ID.test(first) ? first : undefined;
}
