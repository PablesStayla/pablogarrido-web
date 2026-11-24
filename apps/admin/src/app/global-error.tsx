"use client";

import { useEffect } from "react";

export default function AdminGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[pegm-admin] error crítico en raíz:", error);
  }, [error]);

  return (
    <html lang="es-CL">
      <body className="bg-bg font-sans text-ink antialiased">
        <main className="mx-auto max-w-2xl px-6 py-20 md:py-28">
          <p className="eyebrow text-accent">Panel PEGM · Error crítico</p>
          <h1 className="mt-6 font-serif text-4xl tracking-tight text-ink md:text-5xl">
            No pudimos cargar el panel<span className="brand-dot">.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
            Ocurrió un fallo inesperado al renderizar la aplicación administrativa. Puedes
            reintentar o volver al acceso principal.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <button type="button" onClick={reset} className="portfolio-button primary">
              Reintentar
            </button>
            <a href="/admin" className="portfolio-button outline">
              Volver al panel
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
