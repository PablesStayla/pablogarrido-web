/**
 * Detección de dispositivo, navegador y país a partir de la cabecera User-Agent
 * y las cabeceras de Vercel. Funciones puras: sin estado, sin efectos.
 */

export function detectDevice(ua: string): "Tablet" | "Móvil" | "Escritorio" {
  if (/ipad|tablet/i.test(ua)) return "Tablet";
  if (/mobile|android|iphone/i.test(ua)) return "Móvil";
  return "Escritorio";
}

export function detectBrowser(ua: string): "Edge" | "Firefox" | "Chrome" | "Safari" | "Otro" {
  if (/Edg\//.test(ua)) return "Edge";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Otro";
}

export function resolveCountry(vercelRequest: boolean, headerValue: string | null): string {
  const geo = vercelRequest ? headerValue : null;
  return geo && /^[A-Z]{2}$/.test(geo) ? geo : "Desconocido";
}

const BOT_PATTERN = /bot|crawler|spider|headless|lighthouse|preview/i;

export function isBotUserAgent(ua: string): boolean {
  return BOT_PATTERN.test(ua);
}
