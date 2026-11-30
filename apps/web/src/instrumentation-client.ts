/**
 * Sentry (navegador). El widget del asistente reporta feedback y errores vía
 * /api/assistant/feedback (sin contenido de conversación); este cliente captura
 * errores JS no manejados y trazas ligeras (10%).
 *
 * Sin NEXT_PUBLIC_SENTRY_DSN válido no inicializa: el sitio funciona igual y
 * CSP no necesita abrir connect-src (los sobres salen por el túnel seguro
 * same-origin `/monitoring`).
 *
 * El SDK se carga diferido (tras `load`, en tiempo ocioso) para sacarlo del JS
 * crítico; los errores previos quedan en búfer. Ver `@/lib/sentry-client-loader`.
 */
import { buildSentryBaseOptions, resolveSentryDsn } from "@/lib/sentry";
import {
  createSentryClientLoader,
  type SentryClientLoader,
  setActiveSentryLoader,
} from "@/lib/sentry-client-loader";

const dsn = resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

const loader: SentryClientLoader | null =
  dsn && typeof window !== "undefined"
    ? createSentryClientLoader({
        win: window,
        importSentry: () => import("@sentry/nextjs"),
        initOptions: buildSentryBaseOptions({ dsn, isClient: true }),
      })
    : null;
setActiveSentryLoader(loader);

export function onRouterTransitionStart(
  href: string,
  navigationType: "push" | "replace" | "traverse",
): void {
  loader?.onRouterTransitionStart(href, navigationType);
}
