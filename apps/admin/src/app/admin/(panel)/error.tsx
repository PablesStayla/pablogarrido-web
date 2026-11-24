"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AdminPanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[pegm-admin] error de renderizado en /(panel):", error);
  }, [error]);

  return (
    <section className="mx-auto max-w-2xl py-16 md:py-24">
      <p className="eyebrow text-accent">Error en el panel</p>
      <h1 className="mt-4 font-serif text-3xl tracking-tight text-ink md:text-5xl">
        No se pudo cargar esta sección<span className="brand-dot">.</span>
      </h1>
      <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted md:text-base">
        Hubo un problema al consultar los datos o renderizar esta vista. Puedes reintentar ahora
        mismo o volver al resumen general del panel.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="portfolio-button primary">
          Reintentar
        </button>
        <Link href="/admin" className="portfolio-button outline">
          Volver al resumen
        </Link>
      </div>
    </section>
  );
}
