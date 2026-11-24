"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { resolveSentryDsn } from "@/lib/sentry";

const SENTRY_ACTIVE = Boolean(resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN));

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[pegm] error crítico en raíz:", error);
    if (SENTRY_ACTIVE) {
      Sentry.captureException(error, { tags: { boundary: "global" } });
    }
  }, [error]);

  return (
    <html lang="es-CL">
      <body className="bg-bg font-sans text-ink antialiased">
        <main className="portfolio-container py-20 md:py-28">
          <p className="eyebrow text-accent">Error crítico</p>
          <h1 className="mt-6 font-serif text-4xl tracking-tight text-ink md:text-6xl">
            No pudimos cargar la aplicación<span className="brand-dot">.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
            Ocurrió un fallo inesperado al renderizar la vista principal. Puedes reintentar o volver
            al inicio.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <button type="button" onClick={reset} className="portfolio-button primary">
              Reintentar
            </button>
            <a href="/" className="portfolio-button outline">
              Volver al inicio
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
