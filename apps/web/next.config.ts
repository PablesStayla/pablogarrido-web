import path from "node:path";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import sharedConfig from "../../next.config";

// Resolve imports and server assets from the monorepo root. Next builds each
// app independently, but both share the validated domain and data modules.
const monorepoRoot = path.resolve(import.meta.dirname, "../..");

const config: NextConfig = {
  ...sharedConfig,
  env: { PEGM_APP: "web" },
  turbopack: { root: monorepoRoot },
  outputFileTracingRoot: monorepoRoot,
  outputFileTracingIncludes: { "/*": ["../../drizzle/**/*"] },
  async redirects() {
    return [
      {
        source: "/laboratorio",
        destination: "/proyectos",
        permanent: true,
      },
      {
        source: "/mi-historia",
        destination: "/#sobre-mi",
        permanent: true,
      },
      {
        source: "/indicadores-mineros",
        destination: "/proyectos/mineria-datos-abiertos",
        permanent: true,
      },
      {
        source: "/casos/analitica-industrial",
        destination: "/proyectos/analitica-procesos-industriales",
        permanent: true,
      },
      {
        source: "/casos/cartografia-minera",
        destination: "/proyectos/cartografia-minera-sig",
        permanent: true,
      },
    ];
  },
};

/**
 * Sentry (sin DSN configurada es inerte), sólo en la app web:
 * - NEXT_PUBLIC_SENTRY_DSN activa SDK + tunnel same-origin /monitoring
 *   (no toca la CSP estricta con nonce ni depende de CDN externo).
 * - La subida de sourcemaps exige las TRES variables en el entorno de build
 *   (SENTRY_AUTH_TOKEN + SENTRY_ORG + SENTRY_PROJECT); sin ellas la subida se
 *   omite — nunca rompe ni CI ni e2e ni el build.
 * - El panel admin no carga Sentry a propósito: aislamiento web/admin.
 */
const sentryActive = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);
const uploadSourcemaps =
  sentryActive &&
  Boolean(process.env.SENTRY_AUTH_TOKEN) &&
  Boolean(process.env.SENTRY_ORG) &&
  Boolean(process.env.SENTRY_PROJECT);

export default withSentryConfig(config, {
  ...(sentryActive ? { tunnelRoute: "/monitoring" } : {}),
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  sourcemaps: { disable: !uploadSourcemaps },
  // Un fallo subiendo sourcemaps nunca rompe ni CI ni el deploy.
  errorHandler: (error) => console.warn("[sentry]", error instanceof Error ? error.message : error),
});
