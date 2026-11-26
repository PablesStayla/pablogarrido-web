import { updateTag } from "next/cache";
import { signRevalidateBody, type WebCacheTag } from "@/lib/revalidate-core";

/**
 * Actualiza los tags de caché de ESTA app (admin) y avisa al sitio público
 * para que expire su Data Cache (misma etiqueta, despliegue distinto).
 *
 * Sustituye a `updateTag()` en las acciones del panel. El aviso al web es
 * best-effort: si `CACHE_REVALIDATE_SECRET`/`WEB_ORIGIN` no están configurados
 * —o el sitio está caído— la acción sigue adelante y el web se corrige solo
 * cuando vence su TTL de seguridad (300 s). Nunca lanza: un webhook roto no
 * puede romper una mutación del panel.
 */
/** Secreto y origen del web; sin ambos el aviso se omite (el web respeta su TTL). */
function webhookConfig(): { secret: string; origin: string } | null {
  const secret = process.env.CACHE_REVALIDATE_SECRET;
  const origin = process.env.WEB_ORIGIN?.replace(/\/+$/, "");
  return secret && origin ? { secret, origin } : null;
}

export async function updateTagsWithWebhook(...tags: WebCacheTag[]): Promise<void> {
  for (const tag of new Set(tags)) updateTag(tag);

  const config = webhookConfig();
  if (!config) return;

  const unique = [...new Set(tags)];
  if (unique.length === 0) return;
  await avisarWeb(config, unique);
}

async function avisarWeb(
  { secret, origin }: { secret: string; origin: string },
  unique: WebCacheTag[],
): Promise<void> {
  const body = JSON.stringify({ tags: unique });
  try {
    const res = await fetch(`${origin}/api/revalidate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-revalidate-signature": signRevalidateBody(secret, body),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) {
      console.warn(
        JSON.stringify({
          level: "warn",
          msg: "revalidate-webhook: respuesta no satisfactoria",
          status: res.status,
          tags: unique,
        }),
      );
    }
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: "warn",
        msg: "revalidate-webhook: aviso fallido (el web respeta su TTL de 300s)",
        err: error instanceof Error ? error.message : String(error),
        tags: unique,
      }),
    );
  }
}
