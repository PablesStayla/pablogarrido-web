/**
 * Sentry (servidor del panel, runtime nodejs). Solo servidor: el admin no carga el
 * SDK en el navegador ni expone túnel, así que la CSP no cambia. Sin
 * NEXT_PUBLIC_SENTRY_DSN válido no inicializa y quedan los logs estructurados.
 *
 * Privacidad: dataCollection desactivada + beforeSend recorta query/headers/usuario.
 */

import * as Sentry from "@sentry/nextjs";
import { buildSentryBaseOptions, resolveSentryDsn } from "@/lib/sentry";

const dsn = resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (dsn) {
  Sentry.init(buildSentryBaseOptions({ dsn }));
}
