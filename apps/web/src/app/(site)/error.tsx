"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";
import { resolveSentryDsn } from "@/lib/sentry";

const SENTRY_ACTIVE = Boolean(resolveSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN));

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Registro local para diagnóstico; el panel de auditoría queda intacto.
    console.error("[pegm] error de renderizado en /(site):", error);
    if (SENTRY_ACTIVE) {
      Sentry.captureException(error, { tags: { boundary: "site" } });
    }
  }, [error]);

  return (
    <div className="portfolio-container py-20 md:py-28">
      <p className="eyebrow text-accent">Error inesperado</p>
      <h1 className="mt-6 font-serif text-4xl tracking-tight text-ink md:text-6xl">
        Algo se salió del balance<span className="brand-dot">.</span>
      </h1>
      <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
        La página no pudo terminar de renderizarse. Puedes reintentar; si el problema persiste,
        escríbeme y lo reviso con el registro del error.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="portfolio-button primary">
          Reintentar
        </button>
        <Link href="/" className="portfolio-button outline">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
