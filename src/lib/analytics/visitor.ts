import { createHmac } from "node:crypto";
import { chileDay } from "@/lib/chile-time";

/**
 * Identificador diario anónimo (cookieless): hash HMAC en dos fases.
 *   1) clave del día = HMAC(secreto, "analytics-day-YYYY-MM-DD") → rota a medianoche (America/Santiago);
 *   2) visitante   = HMAC(clave del día, ip | user-agent) → hex de 64 caracteres.
 *
 * Ni la IP ni el User-Agent se almacenan ni se registran: solo alimentan el
 * hash en memoria durante la petición. Sin enlace posible entre días, un
 * navegador no es "recurrente" por construcción. La IP puede ser suplantada,
 * pero nunca se usa para nada más que agregar visitas del día.
 */
export function dailyVisitorId(secret: string, now: number, ip: string, userAgent: string): string {
  const dayKey = createHmac("sha256", secret)
    .update(`analytics-day-${chileDay(now)}`)
    .digest("hex");
  return createHmac("sha256", dayKey).update(`${ip}|${userAgent}`).digest("hex");
}
