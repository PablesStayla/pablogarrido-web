import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "404 · Página no encontrada",
  robots: { index: false, follow: false },
};

/**
 * 404 global (cualquier ruta no resuelta). La variante con el marco del sitio
 * vive en `(site)/not-found.tsx` y se usa cuando notFound() ocurre dentro del sitio.
 */
export default function GlobalNotFound() {
  return (
    <main id="contenido" className="portfolio-container py-20 md:py-28">
      <p className="eyebrow text-accent">Error 404 / Fuera de rumbo</p>
      <h1 className="mt-6 font-serif text-[clamp(72px,16vw,160px)] leading-none font-medium tracking-tight text-ink">
        4<span className="text-accent">0</span>4
        <span className="copper-dot">.</span>
      </h1>
      <p className="mt-6 max-w-md text-base leading-relaxed text-muted">
        Esta veta no conduce a ningún yacimiento conocido. Es posible que el enlace haya cambiado
        o que la página ya no exista.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/" className="portfolio-button primary">
          Volver al inicio
        </Link>
        <Link href="/laboratorio" className="portfolio-button outline">
          Ir al laboratorio
        </Link>
      </div>
    </main>
  );
}
