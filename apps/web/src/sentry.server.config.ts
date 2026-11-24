/**
 * Sentry (servidor, runtime nodejs). Sin NEXT_PUBLIC_SENTRY_DSN válido no
 * inicializa: el sitio sigue funcionando con logs estructurados (ver
 * instrumentation.ts).
 *
 * Privacidad: dataCollection desactivada + beforeSend recorta query/headers/usuario.
 * El widget del asistente no envía contenido de conversación a Sentry.
 */

import * as Sentry from "@sentry/nextjs";
import { buildSentryBaseOptions, resolveSentryDsn } from "@/lib/sentry";

const dsn = resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (dsn) {
  Sentry.init(buildSentryBaseOptions({ dsn }));
}
