import type { NextConfig } from "next";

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
  allowedDevOrigins: [
    "*.e2b.app",
    "**.e2b.app",
    "*.run.app",
    "**.run.app",
    "*.usercontent.goog",
    "**.usercontent.goog",
    "127.0.0.1",
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "*.run.app",
        "**.run.app",
        "*.usercontent.goog",
        "**.usercontent.goog",
        "localhost:3000",
        "127.0.0.1:3000",
      ],
    },
  },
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

export default nextConfig;
