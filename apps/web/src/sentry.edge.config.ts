/** Sentry (edge). Mismo guard de DSN y saneamiento PII que sentry.server.config.ts. */
import * as Sentry from "@sentry/nextjs";
import { buildSentryBaseOptions, resolveSentryDsn } from "@/lib/sentry";

const dsn = resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (dsn) {
  Sentry.init(buildSentryBaseOptions({ dsn }));
}
