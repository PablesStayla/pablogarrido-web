import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Headers de seguridad HTTP estáticos — solo en build de producción.
 * Vercel añade HSTS sobre HTTPS, así que no se duplica aquí.
 *
 * Content-Security-Policy NO se define aquí: es por petición y con nonce
 * (ver apps/web/src/proxy.ts y apps/admin/src/proxy.ts). Definirla como
 * header estático duplicaría el directiva en cada respuesta (dos CSP = ambas
 * se aplican = sitio roto).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  agentRules: false,
  reactStrictMode: true,
  serverExternalPackages: ["pg"],
  allowedDevOrigins: ["*.e2b.app"],
  ...(process.env.NODE_ENV === "production"
    ? {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: securityHeaders,
            },
          ];
        },
      }
    : {}),
};

/**
 * Sentry (sin DSN configurada es inerte):
 * - NEXT_PUBLIC_SENTRY_DSN activa SDK + tunnel same-origin /monitoring
 *   (no toca la CSP estricta con nonce ni depende de CDN externo).
 * - La subida de sourcemaps exige las TRES variables en el entorno de build
 *   (SENTRY_AUTH_TOKEN + SENTRY_ORG + SENTRY_PROJECT); sin ellas el build
 *   avanza tal cual (disable) — nunca rompe ni CI ni CI/e2e.
 */
const sentryActive = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);
const uploadSourcemaps =
  sentryActive &&
  Boolean(process.env.SENTRY_AUTH_TOKEN) &&
  Boolean(process.env.SENTRY_ORG) &&
  Boolean(process.env.SENTRY_PROJECT);

export default withSentryConfig(nextConfig, {
  ...(sentryActive ? { tunnelRoute: "/monitoring" } : {}),
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  sourcemaps: { disable: !uploadSourcemaps },
  // Un fallo subiendo sourcemaps nunca rompe ni CI ni el deploy.
  errorHandler: (error) => console.warn("[sentry]", error instanceof Error ? error.message : error),
});
